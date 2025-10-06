// KuzuDB Graph Database Integration for Dependency Analysis

import { DependencyNode, DependencyEdge, DependencyGraph, GraphQuery, GraphQueryResult, DatabaseConfig } from '../../../types/database';

export class KuzuDBClient {
  private db: any = null;
  private conn: any = null;
  private config: DatabaseConfig['kuzudb'];

  constructor(config: DatabaseConfig['kuzudb']) {
    this.config = config;
  }

  async connect(): Promise<void> {
    if (this.isConnected()) {
      console.log('✅ KuzuDB already connected');
      return;
    }

    try {
      // Use correct kuzu-wasm import for Node.js
      const kuzu = require("kuzu-wasm/nodejs");
      
      // Create in-memory database and connection using proper WASM API
      this.db = new kuzu.Database(":memory:", 1 << 30 /* 1GB */);
      this.conn = new kuzu.Connection(this.db, 4);
      
      await this.initializeSchema();
      console.log('✅ KuzuDB WASM connected successfully');
    } catch (error) {
      console.error('❌ Failed to connect to KuzuDB WASM:', error);
      // Fallback to mock implementation if KuzuDB fails
      console.warn('⚠️ KuzuDB WASM not available - using mock implementation');
      this.db = { mock: true };
      this.conn = { mock: true, query: async () => ({ getAll: async () => [] }) };
    }
  }

  private async ensureConnected(): Promise<void> {
    if (!this.isConnected()) {
      throw new Error('Database not connected. Call connect() first.');
    }
    
    // For mock connections, don't validate further
    if (this.conn?.mock) {
      return;
    }
    
    // Test the connection with a simple query
    try {
      await this.executeQuery('MATCH (n) RETURN count(n) LIMIT 1');
    } catch (error) {
      console.warn('❌ Connection test failed, reconnecting...');
      await this.connect();
    }
  }

  private async initializeSchema(): Promise<void> {
    try {
      // Create node table for code elements
      await this.executeQuery(`
        CREATE NODE TABLE IF NOT EXISTS CodeNode(
          id STRING, 
          type STRING, 
          name STRING, 
          filePath STRING,
          startLine INT64,
          endLine INT64,
          complexity INT64,
          metadata STRING,
          PRIMARY KEY(id)
        )
      `);

      // Create relationship table for dependencies
      await this.executeQuery(`
        CREATE REL TABLE IF NOT EXISTS DependsOn(
          FROM CodeNode TO CodeNode,
          id STRING,
          type STRING,
          strength DOUBLE,
          lineNumber INT64,
          context STRING,
          metadata STRING
        )
      `);

      console.log('📊 KuzuDB schema initialized');
    } catch (error) {
      console.error('❌ Failed to initialize schema:', error);
      throw error;
    }
  }

  private async executeQuery(query: string): Promise<any> {
    if (this.conn?.mock) {
      console.log('🔧 Mock query execution:', query);
      return []; // Return empty result for mock
    }

    try {
      // Use the correct WASM API - query method returns a result that needs to be processed
      const queryResult = await this.conn.query(query);
      
      try {
        // Get all objects from the result
        const rows = await queryResult.getAllObjects();
        await queryResult.close();
        return rows;
      } catch {
        // Fallback for non-select queries
        await queryResult.close();
        return [];
      }
    } catch (error) {
      console.error('❌ Query execution failed:', query, error);
      throw error;
    }
  }

  async insertNodes(nodes: DependencyNode[]): Promise<void> {
    await this.ensureConnected();

    try {
      for (const node of nodes) {
        const query = `
          MERGE (n:CodeNode {id: '${node.id}'})
          ON CREATE SET
            n.type = '${node.type}',
            n.name = '${node.name.replace(/'/g, "\\'")}',
            n.filePath = '${node.filePath}',
            n.startLine = ${node.startLine || 0},
            n.endLine = ${node.endLine || 0},
            n.complexity = ${node.metadata.complexity || 0},
            n.metadata = '${JSON.stringify(node.metadata).replace(/'/g, "\\'")}'
          ON MATCH SET
            n.type = '${node.type}',
            n.name = '${node.name.replace(/'/g, "\\'")}',
            n.filePath = '${node.filePath}',
            n.startLine = ${node.startLine || 0},
            n.endLine = ${node.endLine || 0},
            n.complexity = ${node.metadata.complexity || 0},
            n.metadata = '${JSON.stringify(node.metadata).replace(/'/g, "\\'")}'
        `;
        
        await this.executeQuery(query);
      }
      console.log(`📥 Upserted ${nodes.length} nodes`);
    } catch (error) {
      console.error('❌ Failed to insert nodes:', error);
      throw error;
    }
  }

  async insertEdges(edges: DependencyEdge[]): Promise<void> {
    await this.ensureConnected();

    try {
      for (const edge of edges) {
        const query = `
          MATCH (from:CodeNode {id: '${edge.from}'}), (to:CodeNode {id: '${edge.to}'})
          MERGE (from)-[r:DependsOn {id: '${edge.id}', type: '${edge.type}'}]->(to)
          ON CREATE SET
            r.strength = ${edge.strength},
            r.lineNumber = ${edge.metadata.lineNumber || 0},
            r.context = '${edge.metadata.context?.replace(/'/g, "\\'") || ""}',
            r.metadata = '${JSON.stringify(edge.metadata).replace(/'/g, "\\'")}'
          ON MATCH SET
            r.strength = ${edge.strength},
            r.lineNumber = ${edge.metadata.lineNumber || 0},
            r.context = '${edge.metadata.context?.replace(/'/g, "\\'") || ""}',
            r.metadata = '${JSON.stringify(edge.metadata).replace(/'/g, "\\'")}'
        `;
        
        await this.executeQuery(query);
      }
      console.log(`📥 Upserted ${edges.length} edges`);
    } catch (error) {
      console.error('❌ Failed to insert edges:', error);
      throw error;
    }
  }

  async findDependencies(nodeId: string, maxDepth: number = 3): Promise<GraphQueryResult> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    if (this.conn?.mock) {
      console.warn('⚠️ Using mock database - returning empty results');
      return {
        nodes: [],
        edges: [],
        metadata: { queryTime: 0, resultCount: 0 }
      };
    }

    try {
      const startTime = Date.now();
      
      // Use proper KuzuDB syntax - start with direct dependencies first
      const query = `
        MATCH (start)-[r:DependsOn]->(deps)
        WHERE start.id = '${nodeId}'
        RETURN start, r, deps
      `;
      
      console.log('🔍 Executing dependencies query:', query);
      const result = await this.executeQuery(query);
      console.log('🔍 Dependencies query result:', result);
      
      const queryTime = Date.now() - startTime;
      
      // Process results into our format
      const nodes: DependencyNode[] = [];
      const edges: DependencyEdge[] = [];
      
      // Add start node if we have results
      if (result.length > 0) {
        const startNode = this.parseNode(result[0].start);
        nodes.push(startNode);
      } else {
        // Try to find the start node by itself
        const nodeQuery = `MATCH (n) WHERE n.id = '${nodeId}' RETURN n`;
        const nodeResult = await this.executeQuery(nodeQuery);
        if (nodeResult.length > 0) {
          nodes.push(this.parseNode(nodeResult[0].n));
        }
      }
      
      // Process dependencies
      for (const row of result) {
        const depNode = this.parseNode(row.deps);
        const relationship = this.parseEdgeFromResult(row.r, row.start.id, row.deps.id);
        
        if (!nodes.find(n => n.id === depNode.id)) {
          nodes.push(depNode);
        }
        
        edges.push(relationship);
      }
      
      // For deeper levels, do recursive queries up to maxDepth
      if (maxDepth > 1 && edges.length > 0) {
        const visited = new Set(nodes.map(n => n.id));
        let currentLevel = nodes.filter(n => n.id !== nodeId);
        
        for (let depth = 2; depth <= maxDepth && currentLevel.length > 0; depth++) {
          const nextLevel: DependencyNode[] = [];
          
          for (const node of currentLevel) {
            const deeperQuery = `
              MATCH (current)-[r:DependsOn]->(deeper)
              WHERE current.id = '${node.id}'
              RETURN current, r, deeper
            `;
            
            const deeperResult = await this.executeQuery(deeperQuery);
            
            for (const row of deeperResult) {
              const deeperNode = this.parseNode(row.deeper);
              
              if (!visited.has(deeperNode.id)) {
                nodes.push(deeperNode);
                nextLevel.push(deeperNode);
                visited.add(deeperNode.id);
                
                const relationship = this.parseEdgeFromResult(row.r, row.current.id, row.deeper.id);
                edges.push(relationship);
              }
            }
          }
          
          currentLevel = nextLevel;
        }
      }
      
      return {
        nodes,
        edges,
        metadata: {
          queryTime,
          resultCount: nodes.length
        }
      };
    } catch (error) {
      console.error('❌ Failed to find dependencies:', error);
      throw error;
    }
  }

  async impactAnalysis(nodeId: string, maxDepth: number = 3): Promise<GraphQueryResult> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    if (this.conn?.mock) {
      console.warn('⚠️ Using mock database - returning empty results');
      return {
        nodes: [],
        edges: [],
        metadata: { queryTime: 0, resultCount: 0 }
      };
    }

    try {
      const startTime = Date.now();
      
      // Find all nodes that depend on the target node (reverse dependencies)
      // Use proper KuzuDB syntax - start with direct impact first
      const query = `
        MATCH (impacted)-[r:DependsOn]->(target)
        WHERE target.id = '${nodeId}'
        RETURN impacted, r, target
      `;
      
      console.log('🔍 Executing impact analysis query:', query);
      const result = await this.executeQuery(query);
      console.log('🔍 Impact analysis query result:', result);
      
      const queryTime = Date.now() - startTime;
      
      const nodes: DependencyNode[] = [];
      const edges: DependencyEdge[] = [];
      
      // Add target node if we have results
      if (result.length > 0) {
        const targetNode = this.parseNode(result[0].target);
        nodes.push(targetNode);
      } else {
        // Try to find the target node by itself
        const nodeQuery = `MATCH (n) WHERE n.id = '${nodeId}' RETURN n`;
        const nodeResult = await this.executeQuery(nodeQuery);
        if (nodeResult.length > 0) {
          nodes.push(this.parseNode(nodeResult[0].n));
        }
      }
      
      // Process impacted nodes
      for (const row of result) {
        const impactedNode = this.parseNode(row.impacted);
        const relationship = this.parseEdgeFromResult(row.r, row.impacted.id, row.target.id);
        
        if (!nodes.find(n => n.id === impactedNode.id)) {
          nodes.push(impactedNode);
        }
        
        edges.push(relationship);
      }
      
      // For deeper levels, do recursive queries up to maxDepth
      if (maxDepth > 1 && edges.length > 0) {
        const visited = new Set(nodes.map(n => n.id));
        let currentLevel = nodes.filter(n => n.id !== nodeId);
        
        for (let depth = 2; depth <= maxDepth && currentLevel.length > 0; depth++) {
          const nextLevel: DependencyNode[] = [];
          
          for (const node of currentLevel) {
            const deeperQuery = `
              MATCH (deeper_impacted)-[r:DependsOn]->(current)
              WHERE current.id = '${node.id}'
              RETURN deeper_impacted, r, current
            `;
            
            const deeperResult = await this.executeQuery(deeperQuery);
            
            for (const row of deeperResult) {
              const deeperNode = this.parseNode(row.deeper_impacted);
              
              if (!visited.has(deeperNode.id)) {
                nodes.push(deeperNode);
                nextLevel.push(deeperNode);
                visited.add(deeperNode.id);
                
                const relationship = this.parseEdgeFromResult(row.r, row.deeper_impacted.id, row.current.id);
                edges.push(relationship);
              }
            }
          }
          
          currentLevel = nextLevel;
        }
      }
      
      return {
        nodes,
        edges,
        metadata: {
          queryTime,
          resultCount: nodes.length
        }
      };
    } catch (error) {
      console.error('❌ Impact analysis failed:', error);
      throw error;
    }
  }

  async findShortestPath(fromId: string, toId: string): Promise<GraphQueryResult> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const startTime = Date.now();
      
      const query = `
        MATCH path = shortestPath((from:CodeNode {id: '${fromId}'})-[r:DependsOn*]->(to:CodeNode {id: '${toId}'}))
        RETURN path
      `;
      
      const result = await this.executeQuery(query);
      const queryTime = Date.now() - startTime;
      
      const nodes: DependencyNode[] = [];
      const edges: DependencyEdge[] = [];
      const paths: DependencyNode[][] = [];
      
      if (result.length > 0) {
        const path = result[0].path;
        const pathNodes: DependencyNode[] = [];
        
        // Extract nodes and edges from path
        for (const node of path.nodes) {
          const parsedNode = this.parseNode(node);
          nodes.push(parsedNode);
          pathNodes.push(parsedNode);
        }
        
        for (const rel of path.rels) {
          edges.push(this.parseEdge(rel));
        }
        
        paths.push(pathNodes);
      }
      
      return {
        nodes,
        edges,
        paths,
        metadata: {
          queryTime,
          resultCount: nodes.length
        }
      };
    } catch (error) {
      console.error('❌ Shortest path query failed:', error);
      throw error;
    }
  }

  async getNodesByType(type: string): Promise<DependencyNode[]> {
    await this.ensureConnected();

    try {
      const query = `
        MATCH (n:CodeNode {type: '${type}'})
        RETURN n
      `;
      
      const result = await this.executeQuery(query);
      return result.map((row: any) => this.parseNode(row.n));
    } catch (error) {
      console.error('❌ Failed to get nodes by type:', error);
      throw error;
    }
  }

  async getNodesByFile(filePath: string): Promise<DependencyNode[]> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const query = `
        MATCH (n:CodeNode {filePath: '${filePath}'})
        RETURN n
      `;
      
      const result = await this.executeQuery(query);
      return result.map((row: any) => this.parseNode(row.n));
    } catch (error) {
      console.error('❌ Failed to get nodes by file:', error);
      throw error;
    }
  }

  private parseNode(nodeData: any): DependencyNode {
    return {
      id: nodeData.id,
      type: nodeData.type,
      name: nodeData.name,
      filePath: nodeData.filePath,
      startLine: nodeData.startLine,
      endLine: nodeData.endLine,
      metadata: JSON.parse(nodeData.metadata || '{}')
    };
  }

  private parseEdge(edgeData: any): DependencyEdge {
    return {
      id: `${edgeData.src}-${edgeData.dst}`,
      from: edgeData.src,
      to: edgeData.dst,
      type: edgeData.type,
      strength: edgeData.strength,
      metadata: {
        lineNumber: edgeData.lineNumber,
        context: edgeData.context,
        ...JSON.parse(edgeData.metadata || '{}')
      }
    };
  }

  private parseEdgeFromResult(edgeData: any, fromId: string, toId: string): DependencyEdge {
    return {
      id: edgeData.id || `${fromId}-${toId}`,
      from: fromId,
      to: toId,
      type: edgeData.type || 'depends',
      strength: edgeData.strength || 1.0,
      metadata: {
        lineNumber: edgeData.lineNumber,
        context: edgeData.context,
        ...JSON.parse(edgeData.metadata || '{}')
      }
    };
  }

  async deleteNode(nodeId: string): Promise<void> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const query = `
        MATCH (n:CodeNode {id: '${nodeId}'})
        DETACH DELETE n
      `;
      
      await this.executeQuery(query);
      console.log(`🗑️ Deleted node: ${nodeId}`);
    } catch (error) {
      console.error('❌ Failed to delete node:', error);
      throw error;
    }
  }

  async deleteByFilePath(filePath: string): Promise<void> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const query = `
        MATCH (n:CodeNode {filePath: '${filePath}'})
        DETACH DELETE n
      `;
      
      await this.executeQuery(query);
      console.log(`🗑️ Deleted nodes for file: ${filePath}`);
    } catch (error) {
      console.error('❌ Failed to delete nodes by file path:', error);
      throw error;
    }
  }

  async getStats(): Promise<{ nodeCount: number; edgeCount: number }> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const nodeQuery = 'MATCH (n:CodeNode) RETURN count(n) as count';
      const edgeQuery = 'MATCH ()-[r:DependsOn]->() RETURN count(r) as count';
      
      const nodeResult = await this.executeQuery(nodeQuery);
      const edgeResult = await this.executeQuery(edgeQuery);
      
      return {
        nodeCount: nodeResult[0]?.count || 0,
        edgeCount: edgeResult[0]?.count || 0
      };
    } catch (error) {
      console.error('❌ Failed to get stats:', error);
      return { nodeCount: 0, edgeCount: 0 };
    }
  }

  async clearAll(): Promise<void> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      // Drop the relationship table first
      try {
        await this.executeQuery('DROP TABLE DependsOn');
        console.log('🗑️ Dropped DependsOn table');
      } catch (error) {
        console.warn('⚠️ Could not drop DependsOn table (might not exist)');
      }
      
      // Drop the node table
      try {
        await this.executeQuery('DROP TABLE CodeNode');
        console.log('🗑️ Dropped CodeNode table');
      } catch (error) {
        console.warn('⚠️ Could not drop CodeNode table (might not exist)');
      }
      
      // Recreate schema
      await this.initializeSchema();
      console.log('🧹 Cleared all graph data and recreated schema');
    } catch (error) {
      console.error('❌ Failed to clear graph data:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.conn) {
      // KuzuDB connections are automatically managed
      this.conn = null;
      this.db = null;
      console.log('👋 KuzuDB disconnected');
    }
  }

  async getAllNodes(): Promise<DependencyNode[]> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const query = `
        MATCH (n:CodeNode) 
        RETURN n.id as id, n.type as type, n.name as name, n.filePath as filePath, 
               n.startLine as startLine, n.endLine as endLine, n.metadata as metadata
      `;
      
      const result = await this.executeQuery(query);
      return result.map((row: any) => ({
        id: row.id,
        type: row.type,
        name: row.name,
        filePath: row.filePath,
        startLine: row.startLine || 1,
        endLine: row.endLine || 1,
        metadata: JSON.parse(row.metadata || '{}')
      }));
    } catch (error) {
      console.error('❌ Failed to get all nodes:', error);
      return [];
    }
  }

  async getAllEdges(): Promise<DependencyEdge[]> {
    if (!this.conn) {
      throw new Error('Database not connected');
    }

    try {
      const query = `
        MATCH (from:CodeNode)-[r:DependsOn]->(to:CodeNode)
        RETURN r.id as id, from.id as from_id, to.id as to_id, r.type as type, 
               r.strength as strength, r.metadata as metadata
      `;
      
      const result = await this.executeQuery(query);
      return result.map((row: any) => ({
        id: row.id || `${row.from_id}-${row.to_id}`,
        from: row.from_id,
        to: row.to_id,
        type: row.type || 'depends',
        strength: row.strength || 1.0,
        metadata: JSON.parse(row.metadata || '{}')
      }));
    } catch (error) {
      console.error('❌ Failed to get all edges:', error);
      return [];
    }
  }

  isConnected(): boolean {
    return this.conn !== null;
  }
}

// Export singleton instance
let kuzuClient: KuzuDBClient | null = null;

export function getKuzuDBClient(config?: DatabaseConfig['kuzudb']): KuzuDBClient {
  if (!kuzuClient) {
    if (!config) {
      config = {
        path: './data/kuzudb',
        readOnly: false
      };
    }
    kuzuClient = new KuzuDBClient(config);
  }
  return kuzuClient;
}