// src/auth/credentials.ts
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
var CRED_DIR = ".copado-flow";
var CRED_FILE = "credentials.enc";
var ALGORITHM = "aes-256-gcm";
function deriveKey() {
  const machineId = process.env.COMPUTERNAME || process.env.HOSTNAME || process.env.USER || "copado-flow-default";
  return crypto.createHash("sha256").update(`copado-flow:${machineId}:credentials`).digest();
}
var CredentialManager = class {
  credPath;
  key;
  constructor(projectRoot) {
    const root = projectRoot || process.cwd();
    this.credPath = path.join(root, CRED_DIR, CRED_FILE);
    this.key = deriveKey();
  }
  /**
   * Store credentials securely.
   */
  store(credentials) {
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
      tag: authTag.toString("hex")
    };
    fs.writeFileSync(this.credPath, JSON.stringify(payload));
  }
  /**
   * Load credentials from encrypted storage.
   */
  load() {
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
  get(key) {
    const creds = this.load();
    return creds[key];
  }
  /**
   * Clear all stored credentials.
   */
  clear() {
    try {
      if (fs.existsSync(this.credPath)) {
        fs.unlinkSync(this.credPath);
      }
    } catch {
    }
  }
  /**
   * Check if credentials exist.
   */
  hasCredentials() {
    const creds = this.load();
    return !!(creds.copadoApiToken || creds.anthropicApiKey);
  }
};
var _instance = null;
function getCredentialManager(projectRoot) {
  if (!_instance) {
    _instance = new CredentialManager(projectRoot);
  }
  return _instance;
}

export {
  getCredentialManager
};
