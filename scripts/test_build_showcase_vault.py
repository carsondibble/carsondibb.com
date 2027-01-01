import base64
import json
import subprocess
import tempfile
import unittest
from pathlib import Path

from build_showcase_vault import build_vault, encrypt_vault


DECRYPT_JS = r"""
const crypto = require('node:crypto');
const chunks = [];
process.stdin.on('data', (c) => chunks.push(c));
process.stdin.on('end', () => {
  const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  const key = crypto.pbkdf2Sync(input.password, input.salt, input.iterations, input.keyBytes, 'sha256');
  const blob = Buffer.from(input.blob, 'base64');
  const iv = blob.subarray(0, 12);
  const tag = blob.subarray(12, 28);
  const ciphertext = blob.subarray(28);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  process.stdout.write(plaintext);
});
"""


def decrypt(blob, password, salt, iterations, key_bytes):
    payload = {
        "password": password,
        "salt": salt,
        "iterations": iterations,
        "keyBytes": key_bytes,
        "blob": blob,
    }
    result = subprocess.run(
        ["node", "-e", DECRYPT_JS],
        input=json.dumps(payload).encode("utf-8"),
        capture_output=True,
        check=True,
    )
    return json.loads(result.stdout.decode("utf-8"))


def parse_vault_file(text):
    values = {}
    for line in text.splitlines():
        line = line.strip()
        if not line.startswith("window.SHOWCASE_VAULT."):
            continue
        key, _, raw = line.partition("=")
        key = key.split(".")[-1].strip()
        values[key] = json.loads(raw.strip().rstrip(";"))
    return values


class BuildShowcaseVaultTests(unittest.TestCase):
    ENTRIES = [
        {
            "slug": "BearLakePhotoshoot",
            "title": "Bear Lake Photoshoot",
            "folderUrl": "https://drive.google.com/drive/folders/1Tfum6LN8VjOXXKkahyDECy7cuBYqu6r7?usp=sharing",
            "access": "public",
        }
    ]

    def test_round_trip_decrypts_with_correct_password(self):
        text = encrypt_vault(self.ENTRIES, "1223")
        values = parse_vault_file(text)

        self.assertNotIn("Bear Lake", text)
        self.assertNotIn("BearLakePhotoshoot", text)
        self.assertEqual(base64.b64decode(values["blob"])[:12].__len__(), 12)

        self.assertEqual(
            self.ENTRIES,
            decrypt(values["blob"], "1223", values["salt"], values["iterations"], values["keyBytes"]),
        )

    def test_wrong_password_fails(self):
        values = parse_vault_file(encrypt_vault(self.ENTRIES, "1223"))
        with self.assertRaises(subprocess.CalledProcessError):
            decrypt(values["blob"], "0000", values["salt"], values["iterations"], values["keyBytes"])

    def test_build_vault_requires_password_and_reads_showcases(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "assets" / "data").mkdir(parents=True)
            (root / "assets" / "data" / "showcases.json").write_text(
                json.dumps(self.ENTRIES), encoding="utf-8"
            )
            import os
            from unittest.mock import patch

            with patch.dict(os.environ, {"SHOWCASE_ADMIN_PASSWORD": "1223"}):
                build_vault(root)
            values = parse_vault_file((root / "assets" / "data" / "showcase-vault.js").read_text(encoding="utf-8"))
            self.assertEqual(
                self.ENTRIES,
                decrypt(values["blob"], "1223", values["salt"], values["iterations"], values["keyBytes"]),
            )

            with patch.dict(os.environ, {"SHOWCASE_ADMIN_PASSWORD": ""}):
                with self.assertRaises(ValueError):
                    build_vault(root)


if __name__ == "__main__":
    unittest.main()