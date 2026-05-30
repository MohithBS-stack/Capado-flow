// ─────────────────────────────────────────────
// copado-flow — Credential Storage
// ─────────────────────────────────────────────
// Simple encrypted-file credential storage.
// Avoids keytar native build dependency.

import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

const CRED_DIR = ".copado-flow";
const CRED_FILE = "credentials.enc";
const ALGORITHM = "aes-256-gcm";

// Machine-specific key derivation
function deriveKey(): Buffer {
  const machineId =
    process.env.COMPUTERNAME ||
    process.env.HOSTNAME ||
    process.env.USER ||
    "copado-flow-default";

  return crypto
    .createHash("sha256")
    .update(`copado-flow:${machineId}:credentials`)
    .digest();
}

export interface Credentials {
  copadoApiToken?: string;
  anthropicApiKey?: string;
  copadoOrgUrl?: string;
}

export class CredentialManager {
  private credPath: string;
  private key: Buffer;

  constructor(projectRoot?: string) {
    const root = projectRoot || process.cwd();
    this.credPath = path.join(root, CRED_DIR, CRED_FILE);
    this.key = deriveKey();
  }

  /**
   * Store credentials securely.
   */
  store(credentials: Credentials): void {
    const dir = path.dirname(this.credPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const existing = this.load();
    const merged = { ...existing, ...credentials };
    const plaintext = JSON.stringify(merged);

    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(ALGORITHM, this.key, iv);

    let encrypted = cipher.update(plaintext, "utf-8", "hex");
    encrypted += cipher.final("hex");
    const authTag = cipher.getAuthTag();

    const payload = {
      iv: iv.toString("hex"),
      data: encrypted,
      tag: authTag.toString("hex"),
    };

    fs.writeFileSync(this.credPath, JSON.stringify(payload));
  }

  /**
   * Load credentials from encrypted storage.
   */
  load(): Credentials {
    try {
      if (!fs.existsSync(this.credPath)) {
        return {};
      }

      const raw = fs.readFileSync(this.credPath, "utf-8");
      const payload = JSON.parse(raw);

      const iv = Buffer.from(payload.iv, "hex");
      const authTag = Buffer.from(payload.tag, "hex");

      const decipher = crypto.createDecipheriv(ALGORITHM, this.key, iv);
      decipher.setAuthTag(authTag);

      let decrypted = decipher.update(payload.data, "hex", "utf-8");
      decrypted += decipher.final("utf-8");

      return JSON.parse(decrypted);
    } catch {
      return {};
    }
  }

  /**
   * Get a specific credential.
   */
  get(key: keyof Credentials): string | undefined {
    const creds = this.load();
    return creds[key];
  }

  /**
   * Clear all stored credentials.
   */
  clear(): void {
    try {
      if (fs.existsSync(this.credPath)) {
        fs.unlinkSync(this.credPath);
      }
    } catch {
      // Ignore
    }
  }

  /**
   * Check if credentials exist.
   */
  hasCredentials(): boolean {
    const creds = this.load();
    return !!(creds.copadoApiToken || creds.anthropicApiKey);
  }
}

// Singleton
let _instance: CredentialManager | null = null;
export function getCredentialManager(projectRoot?: string): CredentialManager {
  if (!_instance) {
    _instance = new CredentialManager(projectRoot);
  }
  return _instance;
}
