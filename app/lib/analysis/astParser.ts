// AST Parser for TypeScript/JavaScript Code Analysis

import * as ts from 'typescript';
import { 
  CodeFile, 
  FileAnalysis, 
  ParsedFunction, 
  ParsedClass, 
  ParsedImport, 
  ParsedExport 
} from '../../../types/analysis';

export class ASTParser {
  private readonly compilerOptions: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Node10,
    allowJs: true,
    jsx: ts.JsxEmit.ReactJSX,
    strict: false, // More lenient for analysis
    skipLibCheck: true,
    skipDefaultLibCheck: true,
  };

  async parseFile(filePath: string): Promise<FileAnalysis | null> {
    const fs = await import('fs/promises');
    
    try {
      // Read file content
      const content = await fs.readFile(filePath, 'utf-8');
      
      // Create a CodeFile object
      const codeFile: CodeFile = {
        path: filePath,
        name: filePath.split('/').pop() || filePath.split('\\').pop() || 'unknown',
        content,
        extension: filePath.split('.').pop() || '',
        language: this.detectLanguage(filePath),
        size: content.length,
        lastModified: new Date()
      };
      
      return await this.analyzeFile(codeFile);
    } catch (error) {
      console.error(`❌ Failed to parse file ${filePath}:`, error);
      return null;
    }
  }

  private detectLanguage(filePath: string): 'typescript' | 'javascript' | 'tsx' | 'jsx' | 'json' | 'md' | 'other' {
    const ext = filePath.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'ts': return 'typescript';
      case 'tsx': return 'tsx';
      case 'js': return 'javascript';
      case 'jsx': return 'jsx';
      case 'json': return 'json';
      case 'md': return 'md';
      default: return 'other';
    }
  }

  async analyzeFile(file: CodeFile): Promise<FileAnalysis> {
    console.log(`🔍 Analyzing: ${file.path}`);
    
    try {
      // Create source file
      const sourceFile = ts.createSourceFile(
        file.path,
        file.content,
        this.getScriptTarget(file.language),
        true,
        this.getScriptKind(file.extension)
      );

      // Extract all code elements
      const functions = this.extractFunctions(sourceFile);
      const classes = this.extractClasses(sourceFile);
      const imports = this.extractImports(sourceFile);
      const exports = this.extractExports(sourceFile);
      const variables = this.extractVariables(sourceFile);
      const types = this.extractTypes(sourceFile);
      const interfaces = this.extractInterfaces(sourceFile);

      // Calculate complexity metrics
      const complexity = this.calculateComplexity(sourceFile, functions, classes);
      
      // Assess code quality
      const quality = this.assessQuality(sourceFile, functions, classes);
      
      // Detect patterns
      const patterns = this.detectPatterns(sourceFile, functions, classes);

      return {
        file,
        functions,
        classes,
        imports,
        exports,
        variables,
        types,
        interfaces,
        complexity,
        quality,
        patterns
      };
    } catch (error) {
      console.error(`❌ Failed to analyze ${file.path}:`, error);
      
      // Return minimal analysis on error
      return {
        file,
        functions: [],
        classes: [],
        imports: [],
        exports: [],
        variables: [],
        types: [],
        interfaces: [],
        complexity: { cyclomatic: 1, cognitive: 1, lines: file.content.split('\\n').length },
        quality: { maintainability: 50, testability: 50, documentation: 0 },
        patterns: { designPatterns: [], antiPatterns: [], codeSmells: [] }
      };
    }
  }

  private getScriptTarget(language: CodeFile['language']): ts.ScriptTarget {
    switch (language) {
      case 'typescript':
      case 'tsx':
        return ts.ScriptTarget.ES2020;
      case 'javascript':
      case 'jsx':
        return ts.ScriptTarget.ES2020;
      default:
        return ts.ScriptTarget.ES2020;
    }
  }

  private getScriptKind(extension: string): ts.ScriptKind {
    switch (extension) {
      case '.ts':
        return ts.ScriptKind.TS;
      case '.tsx':
        return ts.ScriptKind.TSX;
      case '.js':
        return ts.ScriptKind.JS;
      case '.jsx':
        return ts.ScriptKind.JSX;
      default:
        return ts.ScriptKind.Unknown;
    }
  }

  private extractFunctions(sourceFile: ts.SourceFile): ParsedFunction[] {
    const functions: ParsedFunction[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node)) {
        const func = this.parseFunction(node, sourceFile);
        if (func) {
          functions.push(func);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return functions;
  }

  private parseFunction(node: ts.FunctionLike, sourceFile: ts.SourceFile): ParsedFunction | null {
    try {
      const start = sourceFile.getLineAndCharacterOfPosition(node.getStart());
      const end = sourceFile.getLineAndCharacterOfPosition(node.getEnd());
      
      let name = 'anonymous';
      if ('name' in node && node.name) {
        name = node.name.getText(sourceFile);
      }

      const parameters = node.parameters.map(param => param.getText(sourceFile));
      
      let returnType: string | undefined;
      if (node.type) {
        returnType = node.type.getText(sourceFile);
      }

      const isAsync = !!(node.modifiers?.some(mod => mod.kind === ts.SyntaxKind.AsyncKeyword));
      const isExported = this.hasExportModifier(node);
      
      const complexity = this.calculateFunctionComplexity(node);
      const dependencies = this.extractFunctionDependencies(node, sourceFile);

      return {
        name,
        startLine: start.line + 1,
        endLine: end.line + 1,
        parameters,
        returnType,
        isAsync,
        isExported,
        complexity,
        dependencies
      };
    } catch (error) {
      console.warn('Failed to parse function:', error);
      return null;
    }
  }

  private extractClasses(sourceFile: ts.SourceFile): ParsedClass[] {
    const classes: ParsedClass[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isClassDeclaration(node)) {
        const cls = this.parseClass(node, sourceFile);
        if (cls) {
          classes.push(cls);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return classes;
  }

  private parseClass(node: ts.ClassDeclaration, sourceFile: ts.SourceFile): ParsedClass | null {
    try {
      const start = sourceFile.getLineAndCharacterOfPosition(node.getStart());
      const end = sourceFile.getLineAndCharacterOfPosition(node.getEnd());
      
      const name = node.name?.getText(sourceFile) || 'AnonymousClass';
      
      const methods: ParsedFunction[] = [];
      const properties: string[] = [];

      for (const member of node.members) {
        if (ts.isMethodDeclaration(member)) {
          const method = this.parseFunction(member, sourceFile);
          if (method) {
            methods.push(method);
          }
        } else if (ts.isPropertyDeclaration(member)) {
          const propName = member.name?.getText(sourceFile);
          if (propName) {
            properties.push(propName);
          }
        }
      }

      let extendsClause: string | undefined;
      let implementsClauses: string[] = [];

      if (node.heritageClauses) {
        for (const clause of node.heritageClauses) {
          if (clause.token === ts.SyntaxKind.ExtendsKeyword) {
            extendsClause = clause.types[0]?.getText(sourceFile);
          } else if (clause.token === ts.SyntaxKind.ImplementsKeyword) {
            implementsClauses = clause.types.map(type => type.getText(sourceFile));
          }
        }
      }

      const isExported = this.hasExportModifier(node);
      const complexity = this.calculateClassComplexity(node, methods);

      return {
        name,
        startLine: start.line + 1,
        endLine: end.line + 1,
        methods,
        properties,
        extends: extendsClause,
        implements: implementsClauses.length > 0 ? implementsClauses : undefined,
        isExported,
        complexity
      };
    } catch (error) {
      console.warn('Failed to parse class:', error);
      return null;
    }
  }

  private extractImports(sourceFile: ts.SourceFile): ParsedImport[] {
    const imports: ParsedImport[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isImportDeclaration(node)) {
        const imp = this.parseImport(node, sourceFile);
        if (imp) {
          imports.push(imp);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return imports;
  }

  private parseImport(node: ts.ImportDeclaration, sourceFile: ts.SourceFile): ParsedImport | null {
    try {
      const source = node.moduleSpecifier.getText(sourceFile).replace(/['"]/g, '');
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const isTypeOnly = !!(node.importClause?.isTypeOnly);

      const imports: ParsedImport['imports'] = [];

      if (node.importClause?.name) {
        // Default import
        imports.push({
          name: node.importClause.name.getText(sourceFile),
          isDefault: true
        });
      }

      if (node.importClause?.namedBindings) {
        if (ts.isNamespaceImport(node.importClause.namedBindings)) {
          // import * as name
          imports.push({
            name: node.importClause.namedBindings.name.getText(sourceFile),
            isDefault: false
          });
        } else if (ts.isNamedImports(node.importClause.namedBindings)) {
          // import { name1, name2 as alias }
          for (const element of node.importClause.namedBindings.elements) {
            imports.push({
              name: element.name.getText(sourceFile),
              alias: element.propertyName?.getText(sourceFile),
              isDefault: false
            });
          }
        }
      }

      return { source, imports, isTypeOnly, line };
    } catch (error) {
      console.warn('Failed to parse import:', error);
      return null;
    }
  }

  private extractExports(sourceFile: ts.SourceFile): ParsedExport[] {
    const exports: ParsedExport[] = [];

    const visit = (node: ts.Node) => {
      if (this.hasExportModifier(node)) {
        const exp = this.parseExport(node, sourceFile);
        if (exp) {
          exports.push(exp);
        }
      } else if (ts.isExportDeclaration(node) || ts.isExportAssignment(node)) {
        const exp = this.parseExportDeclaration(node, sourceFile);
        if (exp) {
          exports.push(exp);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return exports;
  }

  private parseExport(node: ts.Node, sourceFile: ts.SourceFile): ParsedExport | null {
    try {
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const isDefault = this.hasDefaultModifier(node);

      if (ts.isFunctionDeclaration(node)) {
        return {
          name: node.name?.getText(sourceFile) || 'default',
          type: 'function',
          isDefault,
          line
        };
      } else if (ts.isClassDeclaration(node)) {
        return {
          name: node.name?.getText(sourceFile) || 'default',
          type: 'class',
          isDefault,
          line
        };
      } else if (ts.isVariableStatement(node)) {
        const declaration = node.declarationList.declarations[0];
        return {
          name: declaration.name.getText(sourceFile),
          type: 'variable',
          isDefault,
          line
        };
      } else if (ts.isInterfaceDeclaration(node)) {
        return {
          name: node.name.getText(sourceFile),
          type: 'interface',
          isDefault,
          line
        };
      } else if (ts.isTypeAliasDeclaration(node)) {
        return {
          name: node.name.getText(sourceFile),
          type: 'type',
          isDefault,
          line
        };
      }

      return null;
    } catch (error) {
      console.warn('Failed to parse export:', error);
      return null;
    }
  }

  private parseExportDeclaration(node: ts.ExportDeclaration | ts.ExportAssignment, sourceFile: ts.SourceFile): ParsedExport | null {
    // Handle export declarations like 'export { name }' or 'export default'
    const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
    
    if (ts.isExportAssignment(node)) {
      return {
        name: 'default',
        type: 'variable',
        isDefault: true,
        line
      };
    }

    // For now, return a generic export
    return {
      name: 'exported',
      type: 'variable',
      isDefault: false,
      line
    };
  }

  private extractVariables(sourceFile: ts.SourceFile): string[] {
    const variables: string[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isVariableDeclaration(node)) {
        const name = node.name.getText(sourceFile);
        variables.push(name);
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return variables;
  }

  private extractTypes(sourceFile: ts.SourceFile): string[] {
    const types: string[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isTypeAliasDeclaration(node)) {
        types.push(node.name.getText(sourceFile));
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return types;
  }

  private extractInterfaces(sourceFile: ts.SourceFile): string[] {
    const interfaces: string[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isInterfaceDeclaration(node)) {
        interfaces.push(node.name.getText(sourceFile));
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
    return interfaces;
  }

  private hasExportModifier(node: ts.Node): boolean {
    return !!(node as any).modifiers?.some((mod: ts.Modifier) => mod.kind === ts.SyntaxKind.ExportKeyword);
  }

  private hasDefaultModifier(node: ts.Node): boolean {
    return !!(node as any).modifiers?.some((mod: ts.Modifier) => mod.kind === ts.SyntaxKind.DefaultKeyword);
  }

  private calculateFunctionComplexity(node: ts.FunctionLike): number {
    let complexity = 1; // Base complexity

    const visit = (node: ts.Node) => {
      switch (node.kind) {
        case ts.SyntaxKind.IfStatement:
        case ts.SyntaxKind.WhileStatement:
        case ts.SyntaxKind.ForStatement:
        case ts.SyntaxKind.ForInStatement:
        case ts.SyntaxKind.ForOfStatement:
        case ts.SyntaxKind.DoWhileStatement:
        case ts.SyntaxKind.SwitchStatement:
        case ts.SyntaxKind.CatchClause:
        case ts.SyntaxKind.ConditionalExpression:
          complexity++;
          break;
        case ts.SyntaxKind.CaseClause:
          complexity++;
          break;
      }
      ts.forEachChild(node, visit);
    };

    if (node.body) {
      visit(node.body);
    }

    return complexity;
  }

  private calculateClassComplexity(node: ts.ClassDeclaration, methods: ParsedFunction[]): number {
    const methodComplexity = methods.reduce((sum, method) => sum + method.complexity, 0);
    const memberCount = node.members.length;
    
    return Math.max(1, Math.floor(methodComplexity + memberCount / 5));
  }

  private calculateComplexity(sourceFile: ts.SourceFile, functions: ParsedFunction[], classes: ParsedClass[]) {
    const lines = sourceFile.getLineStarts().length;
    const cyclomaticComplexity = functions.reduce((sum, fn) => sum + fn.complexity, 0) +
                                classes.reduce((sum, cls) => sum + cls.complexity, 0);
    
    return {
      cyclomatic: Math.max(1, cyclomaticComplexity),
      cognitive: Math.max(1, Math.floor(cyclomaticComplexity * 1.2)), // Rough estimate
      lines
    };
  }

  private assessQuality(sourceFile: ts.SourceFile, functions: ParsedFunction[], classes: ParsedClass[]) {
    const totalElements = functions.length + classes.length;
    const complexFunctions = functions.filter(fn => fn.complexity > 10).length;
    const largeClasses = classes.filter(cls => cls.methods.length > 20).length;
    
    // Simple quality scoring (0-100)
    const maintainability = Math.max(0, 100 - (complexFunctions * 10) - (largeClasses * 15));
    const testability = Math.max(0, 100 - (complexFunctions * 5));
    
    // Check for comments as documentation indicator
    const content = sourceFile.getFullText();
    const commentMatches = content.match(/\/\*[\s\S]*?\*\/|\/\/.*$/gm);
    const documentation = commentMatches ? Math.min(100, commentMatches.length * 5) : 0;
    
    return {
      maintainability: Math.round(maintainability),
      testability: Math.round(testability),
      documentation: Math.round(documentation)
    };
  }

  private detectPatterns(sourceFile: ts.SourceFile, functions: ParsedFunction[], classes: ParsedClass[]) {
    const content = sourceFile.getFullText();
    const designPatterns: string[] = [];
    const antiPatterns: string[] = [];
    const codeSmells: string[] = [];

    // Detect common patterns
    if (content.includes('getInstance') || content.includes('instance')) {
      designPatterns.push('Singleton');
    }
    if (content.includes('Observable') || content.includes('subscribe')) {
      designPatterns.push('Observer');
    }
    if (content.includes('factory') || content.includes('Factory')) {
      designPatterns.push('Factory');
    }
    if (content.includes('Builder') || content.includes('build()')) {
      designPatterns.push('Builder');
    }

    // Detect anti-patterns
    const longFunctions = functions.filter(fn => fn.complexity > 15);
    if (longFunctions.length > 0) {
      antiPatterns.push('Long Method');
    }
    
    const largeClasses = classes.filter(cls => cls.methods.length > 25);
    if (largeClasses.length > 0) {
      antiPatterns.push('Large Class');
    }

    // Detect code smells
    if (functions.some(fn => fn.parameters.length > 5)) {
      codeSmells.push('Long Parameter List');
    }
    if (content.includes('any') && content.match(/:\\s*any/g)?.length > 5) {
      codeSmells.push('Excessive Any Types');
    }
    if (content.match(/console\\.(log|warn|error)/g)?.length > 10) {
      codeSmells.push('Excessive Logging');
    }

    return { designPatterns, antiPatterns, codeSmells };
  }

  private extractFunctionDependencies(node: ts.FunctionLike, sourceFile: ts.SourceFile): string[] {
    const dependencies: string[] = [];

    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const expression = node.expression.getText(sourceFile);
        if (!dependencies.includes(expression)) {
          dependencies.push(expression);
        }
      } else if (ts.isIdentifier(node)) {
        const name = node.getText(sourceFile);
        // Only add if it's not a keyword or common identifier
        if (name.length > 1 && !this.isKeyword(name) && !dependencies.includes(name)) {
          dependencies.push(name);
        }
      }
      ts.forEachChild(node, visit);
    };

    if (node.body) {
      visit(node.body);
    }

    return dependencies.slice(0, 20); // Limit to avoid noise
  }

  private isKeyword(identifier: string): boolean {
    const keywords = ['if', 'else', 'for', 'while', 'return', 'function', 'const', 'let', 'var', 'true', 'false', 'null', 'undefined'];
    return keywords.includes(identifier);
  }
}

// Export singleton instance
let astParser: ASTParser | null = null;

export function getASTParser(): ASTParser {
  if (!astParser) {
    astParser = new ASTParser();
  }
  return astParser;
}