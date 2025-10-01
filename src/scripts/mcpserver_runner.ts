#!/usr/bin/env node

/**
 * Standalone MCP Server
 * Runs MCP as a standalone service with NestJS.
 * For integrated mode, use McpModule inside AppModule with MCP_ENABLED=true.
 */

import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { McpModule } from '../core/infrastructure/adapters/mcp/mcp.module';
import { McpServerService } from '../core/infrastructure/adapters/mcp/services/mcp-server.service';

async function bootstrap() {
  const logger = new Logger('MCP Server');

  try {
    // Force enable MCP for standalone mode
    process.env.API_MCP_SERVER_ENABLED = 'true';

    const app = await NestFactory.create(McpModule, {
      logger: ['error', 'warn', 'log'],
    });

    // Enable CORS for MCP clients
    app.enableCors({
      origin: '*',
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'mcp-session-id'],
      exposedHeaders: ['mcp-session-id'],
    });

    const port = Number(process.env.MCP_PORT) || 3001;
    const host = '0.0.0.0';

    await app.listen(port, host);

    logger.log(`🚀 MCP Server running at http://${host}:${port}`);
    logger.log(`📡 Endpoints: /mcp (POST/GET/DELETE), /health (GET)`);

    const mcpService = app.get(McpServerService);

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      logger.warn(`Received ${signal}. Shutting down MCP Server...`);
      try {
        await mcpService.cleanup();
        await app.close();
        logger.log('✅ MCP Server shutdown complete');
        process.exit(0);
      } catch (err) {
        logger.error('❌ Error during shutdown', err instanceof Error ? err.stack : err);
        process.exit(1);
      }
    };

    // Register shutdown hooks
    ['SIGINT', 'SIGTERM'].forEach((sig) => process.on(sig, () => shutdown(sig)));

  } catch (err) {
    const errorMsg = err instanceof Error ? err.stack : JSON.stringify(err);
    logger.error('❌ Failed to start MCP Server', errorMsg);
    process.exit(1);
  }
}

bootstrap();
