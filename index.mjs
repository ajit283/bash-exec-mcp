import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { execFile } from "node:child_process";

const server = new McpServer({
  name: "bash-exec",
  version: "1.0.0",
});

server.tool(
  "bash_exec",
  "Execute a bash command and return its output",
  {
    command: z.string().describe("The bash command to execute"),
    cwd: z
      .string()
      .optional()
      .describe("Working directory (defaults to home directory)"),
    timeout: z
      .number()
      .optional()
      .default(30000)
      .describe("Timeout in milliseconds (default: 30s)"),
  },
  async ({ command, cwd, timeout }) => {
    return new Promise((resolve) => {
      execFile(
        "/bin/bash",
        ["-c", command],
        {
          cwd: cwd || process.env.HOME,
          timeout,
          maxBuffer: 1024 * 1024 * 10, // 10MB
          env: { ...process.env },
        },
        (error, stdout, stderr) => {
          const parts = [];
          if (stdout) parts.push(stdout);
          if (stderr) parts.push(`[stderr]\n${stderr}`);
          if (error && error.killed)
            parts.push(`[error] Process timed out after ${timeout}ms`);
          else if (error && !stderr)
            parts.push(`[error] Exit code ${error.code}: ${error.message}`);

          resolve({
            content: [
              {
                type: "text",
                text: parts.join("\n") || "(no output)",
              },
            ],
            isError: !!error,
          });
        }
      );
    });
  }
);

const transport = new StdioServerTransport();
await server.connect(transport);
