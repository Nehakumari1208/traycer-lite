// LanceDB Vector Database Integration for Code Embeddings

// Temporary: Make lancedb import optional to avoid build issues
let lancedb: any = null;
try {
  lancedb = require('@lancedb/lancedb');
} catch (error) {
  console.warn('⚠️ LanceDB not available:', error);
}

import { CodeEmbedding, VectorSearchQuery, VectorSearchResult, DatabaseConfig } from '../../../types/database';

export class LanceDBClient {
  private db: any = null;
  private table: any = null;
  private config: DatabaseConfig['lancedb'];

  constructor(config: DatabaseConfig['lancedb']) {
    this.config = config;
  }

  async connect(): Promise<void> {
    if (this.isConnected()) {
      console.log('✅ LanceDB already connected');
      return;
    }

    if (!lancedb) {
      console.warn('⚠️ LanceDB not available - using mock implementation');
      this.db = { mock: true };
      this.table = { mock: true };
      return;
    }

    try {
      this.db = await lancedb.connect(this.config.path);
      console.log('✅ LanceDB connected successfully');
      
      // Always create table with correct schema to avoid schema mismatch issues
      console.log(`📝 Creating table with correct schema: ${this.config.tableName}`);
      await this.createTable();
    } catch (error) {
      console.error('❌ Failed to connect to LanceDB:', error);
      throw new Error(`LanceDB connection failed: ${error}`);
    }
  }

  private async ensureConnected(): Promise<void> {
    if (!this.isConnected()) {
      console.warn('🔄 LanceDB not connected, attempting to reconnect...');
      await this.connect();
    }
    
    // For mock connections, don't validate further
    if (this.table?.mock) {
      return;
    }
    
    // Test the connection
    try {
      await this.table.countRows();
    } catch (error) {
      console.warn('❌ LanceDB connection test failed, reconnecting...', error);
      await this.connect();
    }
  }

  private async createTable(): Promise<void> {
    // Create table with sample data to establish schema with all expected fields
    const sampleData = [{
      id: 'sample',
      filePath: '/sample.ts',
      functionName: 'sampleFunction',
      className: '', // Use empty string instead of null to avoid schema inference issues
      codeSnippet: 'function sampleFunction() { return "hello"; }',
      embedding: new Array(384).fill(0), // 384-dimensional embeddings
      semanticTags: ['function', 'typescript'],
      complexity: 1,
      // Flatten metadata fields to avoid nested object schema issues
      fileName: 'sample.ts',
      language: 'typescript',
      size: 100,
      lastModified: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }];

    this.table = await this.db.createTable(this.config.tableName, sampleData, { mode: "overwrite" });
    
    // Remove sample data
    await this.table.delete('id = "sample"');
    console.log(`✨ Created new table: ${this.config.tableName}`);
  }

  async insertEmbeddings(embeddings: CodeEmbedding[]): Promise<void> {
    await this.ensureConnected();

    try {
      const data = embeddings.map(embedding => ({
        id: embedding.id,
        filePath: embedding.filePath,
        functionName: embedding.functionName || '',
        className: embedding.className || '',
        codeSnippet: embedding.codeSnippet,
        embedding: embedding.embedding,
        semanticTags: embedding.semanticTags,
        complexity: embedding.complexity,
        // Flatten metadata fields to match schema
        fileName: embedding.metadata?.fileName || '',
        language: embedding.metadata?.language || '',
        size: embedding.metadata?.size || 0,
        lastModified: embedding.metadata?.lastModified || new Date().toISOString(),
        createdAt: embedding.createdAt.toISOString(),
        updatedAt: embedding.updatedAt.toISOString()
      }));

      await this.table.add(data);
      console.log(`📥 Inserted ${embeddings.length} embeddings`);
    } catch (error) {
      console.error('❌ Failed to insert embeddings:', error);
      throw error;
    }
  }

  async searchSimilar(query: VectorSearchQuery): Promise<VectorSearchResult[]> {
    if (!this.table) {
      throw new Error('Database not connected');
    }

    try {
      let searchQuery = this.table.vectorSearch(query.embedding);
      
      if (query.limit) {
        searchQuery = searchQuery.limit(query.limit);
      }

      // Add filters if specified
      if (query.filters) {
        let whereClause = '';
        const conditions: string[] = [];

        if (query.filters.filePath) {
          conditions.push(`filePath LIKE '%${query.filters.filePath}%'`);
        }
        if (query.filters.type) {
          conditions.push(`type = '${query.filters.type}'`);
        }
        if (query.filters.tags && query.filters.tags.length > 0) {
          // Note: This is a simplified tag search - in production you'd want better array handling
          const tagConditions = query.filters.tags.map(tag => `semanticTags LIKE '%${tag}%'`);
          conditions.push(`(${tagConditions.join(' OR ')})`);
        }

        if (conditions.length > 0) {
          whereClause = conditions.join(' AND ');
          searchQuery = searchQuery.where(whereClause);
        }
      }

      const results = await searchQuery.toArray();
      
      return results.map((result: any) => ({
        item: {
          ...result,
          createdAt: new Date(result.createdAt),
          updatedAt: new Date(result.updatedAt)
        } as CodeEmbedding,
        score: result._distance ? 1 - result._distance : 0, // Convert distance to similarity score
        distance: result._distance || 0
      }));
    } catch (error) {
      console.error('❌ Vector search failed:', error);
      throw error;
    }
  }

  async searchByText(queryText: string, limit: number = 10): Promise<VectorSearchResult[]> {
    // LanceDB text search using the search() method
    await this.ensureConnected();

    if (this.table?.mock) {
      console.log('🔧 Mock LanceDB text search for:', queryText);
      return [];
    }

    try {
      // Use the search() method with queryType 'fts' for full-text search
      // This requires an FTS index to be created on text columns
      const results = await this.table
        .search(queryText, 'fts')
        .limit(limit)
        .toArray();

      return results.map((result: any) => ({
        item: {
          ...result,
          createdAt: new Date(result.createdAt),
          updatedAt: new Date(result.updatedAt)
        } as CodeEmbedding,
        score: result._score || 0.8, // Use BM25 score if available
        distance: result._distance || 0.2
      }));
    } catch (error) {
      console.error('❌ Text search failed, trying fallback:', error);
      
      // Fallback to SQL-like query if FTS index doesn't exist
      try {
        const results = await this.table.query()
          .where(`"codeSnippet" LIKE '%${queryText}%' OR "functionName" LIKE '%${queryText}%'`)
          .limit(limit)
          .toArray();

        return results.map((result: any) => ({
          item: {
            ...result,
            createdAt: new Date(result.createdAt),
            updatedAt: new Date(result.updatedAt)
          } as CodeEmbedding,
          score: 0.8,
          distance: 0.2
        }));
      } catch (fallbackError) {
        console.error('❌ Fallback search also failed:', fallbackError);
        return [];
      }
    }
  }

  async updateEmbedding(id: string, updates: Partial<CodeEmbedding>): Promise<void> {
    if (!this.table) {
      throw new Error('Database not connected');
    }

    try {
      const updateData = {
        ...updates,
        updatedAt: new Date().toISOString()
      };

      await this.table.update().where(`id = '${id}'`).set(updateData);
      console.log(`📝 Updated embedding: ${id}`);
    } catch (error) {
      console.error('❌ Failed to update embedding:', error);
      throw error;
    }
  }

  async deleteEmbedding(id: string): Promise<void> {
    if (!this.table) {
      throw new Error('Database not connected');
    }

    try {
      await this.table.delete(`id = '${id}'`);
      console.log(`🗑️ Deleted embedding: ${id}`);
    } catch (error) {
      console.error('❌ Failed to delete embedding:', error);
      throw error;
    }
  }

  async deleteByFilePath(filePath: string): Promise<void> {
    if (!this.table) {
      throw new Error('Database not connected');
    }

    try {
      await this.table.delete(`filePath = '${filePath}'`);
      console.log(`🗑️ Deleted embeddings for file: ${filePath}`);
    } catch (error) {
      console.error('❌ Failed to delete embeddings by file path:', error);
      throw error;
    }
  }

  async getStats(): Promise<{ recordCount: number; tableSize: number }> {
    if (!this.table) {
      throw new Error('Database not connected');
    }

    try {
      const count = await this.table.countRows();
      
      return {
        recordCount: count,
        tableSize: 0 // LanceDB doesn't provide direct size info easily
      };
    } catch (error) {
      console.error('❌ Failed to get stats:', error);
      return { recordCount: 0, tableSize: 0 };
    }
  }

  async clearAll(): Promise<void> {
    await this.ensureConnected();

    try {
      // Force drop and recreate table to ensure clean schema
      if (this.db && !this.db.mock) {
        try {
          // Try to get list of tables and drop if exists
          const tableNames = await this.db.tableNames();
          if (tableNames.includes(this.config.tableName)) {
            console.log(`🗑️ Dropping existing table: ${this.config.tableName}`);
            await this.db.dropTable(this.config.tableName);
          }
        } catch (error) {
          console.warn('⚠️ Could not drop table (might not exist):', error.message);
        }
      }
      
      // Always recreate table with correct schema
      await this.createTable();
      console.log('🧹 Cleared all embeddings and recreated table');
    } catch (error) {
      console.error('❌ Failed to clear embeddings:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    // LanceDB doesn't require explicit disconnection
    this.db = null;
    this.table = null;
    console.log('👋 LanceDB disconnected');
  }

  isConnected(): boolean {
    return this.db !== null && this.table !== null;
  }
}

// Export singleton instance
let lanceClient: LanceDBClient | null = null;

export function getLanceDBClient(config?: DatabaseConfig['lancedb']): LanceDBClient {
  if (!lanceClient) {
    if (!config) {
      config = {
        path: './data/lancedb',
        tableName: 'code_embeddings'
      };
    }
    lanceClient = new LanceDBClient(config);
  }
  return lanceClient;
}