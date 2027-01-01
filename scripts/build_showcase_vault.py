"""Build the encrypted showcase list used by the private showcase dashboard.

Reads assets/data/showcases-private.json (every showcase, public and private)
when present, otherwise assets/data/showcases.json, and writes
assets/data/showcase-vault.js containing the AES-256-GCM blob plus the PBKDF2
parameters. The key is derived from the SHOWCASE_ADMIN_PASSWORD secret; the
same passphrase is typed into the dashboard at login time, so no password
(nor the plaintext list) is ever written to the site.

showcases-private.json is not deployed (see the staging step in the workflow),
so private showcases never appear in the public site files.
"""
import base64
import json
import os
import secrets
import subprocess
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SHOWCASES_FILE = ROOT / "assets" / "data" / "showcases.json"
PRIVATE_SHOWCASES_FILE = ROOT / "assets" / "data" / "showcases-private.json"
VAULT_FILE = ROOT / "assets" / "data" / "showcase-vault.js"

SALT = "carsondibb-showcase-admin-v1"
ITERATIONS = 100000
KEY_BYTES = 32
IV_BYTES = 12
TAG_BYTES = 16

NODE_SCRIPT = r"""
const crypto = require('node:crypto');
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const key = crypto.pbkdf2Sync(input.password, input.salt, input.iterations, input.keyBytes, 'sha256');
  const iv = Buffer.from(input.iv, 'base64');
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(input.plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  process.stdout.write(JSON.stringify({ ciphertext: ciphertext.toString('base64'), tag: tag.toString('base64') }));
});
"""


def encrypt_vault(entries, password):
    if not password:
        raise ValueError("SHOWCASE_ADMIN_PASSWORD is required to build the showcase vault.")
    plaintext = json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
    iv = secrets.token_bytes(IV_BYTES)
    payload = {
        "password": password,
        "plaintext": plaintext,
        "salt": SALT,
        "iterations": ITERATIONS,
        "keyBytes": KEY_BYTES,
        "iv": base64.b64encode(iv).decode("ascii"),
    }
    result = subprocess.run(
        ["node", "-e", NODE_SCRIPT],
        input=json.dumps(payload).encode("utf-8"),
        capture_output=True,
        check=False,
    )
    if result.returncode != 0:
        raise RuntimeError(f"Vault encryption failed: {result.stderr.decode('utf-8', 'replace').strip()}")
    encrypted = json.loads(result.stdout.decode("utf-8"))
    ciphertext = base64.b64decode(encrypted["ciphertext"])
    tag = base64.b64decode(encrypted["tag"])
    blob = base64.b64encode(iv + tag + ciphertext).decode("ascii")
    return "\n".join(
        [
            "window.SHOWCASE_VAULT = window.SHOWCASE_VAULT || Object.create(null);",
            f"window.SHOWCASE_VAULT.salt = {json.dumps(SALT)};",
            f"window.SHOWCASE_VAULT.iterations = {ITERATIONS};",
            f"window.SHOWCASE_VAULT.keyBytes = {KEY_BYTES};",
            f"window.SHOWCASE_VAULT.blob = {json.dumps(blob)};",
            "",
        ]
    )


def load_showcases(showcases_file=SHOWCASES_FILE):
    data = json.loads(Path(showcases_file).read_text(encoding="utf-8-sig"))
    if not isinstance(data, list):
        raise ValueError("showcases.json must contain a list of showcases.")
    return data


def build_vault(root=ROOT):
    root = Path(root)
    data_dir = root / "assets" / "data"
    source = data_dir / "showcases-private.json"
    if not source.is_file():
        source = data_dir / "showcases.json"
    showcases = load_showcases(source)
    password = os.environ.get("SHOWCASE_ADMIN_PASSWORD", "").strip()
    if not password:
        raise ValueError(
            "Set the SHOWCASE_ADMIN_PASSWORD GitHub Actions secret (and local env when building) "
            "to generate the private showcase vault."
        )
    (data_dir / "showcase-vault.js").write_text(
        encrypt_vault(showcases, password),
        encoding="utf-8",
        newline="\n",
    )
    print(f"Wrote encrypted vault for {len(showcases)} showcases.")


if __name__ == "__main__":
    try:
        build_vault()
    except Exception as error:  # noqa: BLE001
        print(error, file=sys.stderr)
        sys.exit(1)