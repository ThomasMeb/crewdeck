import { Tunnel } from "cloudflared";
import { randomBytes } from "node:crypto";

let activeTunnel: Tunnel | null = null;
let tunnelUrl: string | null = null;
let tunnelToken: string | null = null;

export function generateTunnelToken(): string {
  tunnelToken = randomBytes(16).toString("hex");
  return tunnelToken;
}

export function getTunnelToken(): string | null {
  return tunnelToken;
}

export function startTunnel(port: number): Promise<string> {
  if (tunnelUrl) return Promise.resolve(tunnelUrl);

  // Generate access token
  if (!tunnelToken) generateTunnelToken();

  return new Promise<string>((resolve, reject) => {
    const t = Tunnel.quick(`http://localhost:${port}`);

    t.on("url", (url: string) => {
      tunnelUrl = url;
      activeTunnel = t;
      resolve(url);
    });

    t.on("connected", (conn) => {
      console.log(`  Tunnel connected via ${conn.location}`);
    });

    t.on("error", (err: Error) => {
      if (!tunnelUrl) reject(err);
      else console.error(`  Tunnel error: ${err.message}`);
    });

    t.on("exit", (code: number | null) => {
      if (code !== 0 && code !== null) {
        console.error(`  Tunnel process exited with code ${code}`);
      }
      tunnelUrl = null;
      activeTunnel = null;
    });
  });
}

export function stopTunnel(): void {
  if (activeTunnel) {
    activeTunnel.stop();
    activeTunnel = null;
    tunnelUrl = null;
  }
}

export function getTunnelUrl(): string | null {
  return tunnelUrl;
}
