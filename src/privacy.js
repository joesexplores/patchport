// Conservative filename filter. Run before opening a changed file.
const directories = new Set([
  '.git', '.ssh', '.aws', '.azure', '.gnupg', '.kube', '.docker', '.terraform',
  'secrets', '.secrets', 'node_modules', 'dist', 'build', 'coverage', '.next',
  '.venv', 'venv', '__pycache__', '.cache', '.turbo', '.patchport'
]);

export function isSensitive(path) {
  const parts = path.toLowerCase().split(/[\\/]/);
  const file = parts.pop();
  return parts.some(part => directories.has(part))
    || /(?:^|\.)env(?:[._-]|$)/.test(file)
    || /^(?:\.npmrc|\.pypirc|\.yarnrc(?:\.yml)?|\.netrc|\.git-credentials|\.gitconfig|\.htpasswd|\.ds_store|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..*)?)$/.test(file)
    || /(?:^|[._-])(?:secrets?|credentials?|service[-_]?account|private[-_]?key|kubeconfig|passwords?)(?:[._-]|$)/.test(file)
    || /\.(?:key|pem|der|p12|pfx|jks|keystore|kdbx|sqlite3?|db|tfstate|tfvars|map|min\.(?:css|js))$/.test(file)
    || /^(?:package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|cargo\.lock|poetry\.lock|uv\.lock)$/.test(file);
}

const mask = '[REDACTED]';
const provider = /\b(?:github_pat_[\w-]{16,}|gh[pousr]_[\w-]{12,}|(?:sk|rk)-(?:proj-|ant-)?[\w-]{12,}|[sr]k_(?:live|test)_[\w-]{10,}|xox[baprs]-[\w-]{10,}|AIza[\w-]{20,}|(?:AKIA|ASIA)[A-Z0-9]{16}|hf_[\w-]{16,}|npm_[\w-]{16,}|eyJ[\w-]{5,}\.[\w-]+\.[\w-]+)/g;
const assignment = /((?:^|[^\w])[\w.-]{0,96}(?:api[-_]?key|access[-_]?key(?:[-_]?id)?|token|secret|password|passwd|pwd|passphrase|authorization|private[-_]?key|client[-_]?secret|cookie|signature)["']?[ \t]*[:=][ \t]*)(?![=>])\S.*/gi;

// Mask entire assignment tails, including quoted values with embedded spaces.
// Diff fragments can omit context, so a human review is still necessary.
export function redact(text) {
  let inKey = false;
  return text.split('\n').map(line => {
    if (/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/.test(line)) inKey = true;
    if (inKey || /-----END [A-Z0-9 ]*PRIVATE KEY-----/.test(line)) {
      if (/-----END [A-Z0-9 ]*PRIVATE KEY-----/.test(line)) inKey = false;
      return (line.match(/^[+ -]/)?.[0] ?? '') + mask;
    }
    return line
      .replace(/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/?#@]+@/gi, '$1' + mask + '@')
      .replace(assignment, '$1' + mask)
      .replace(/(\b(?:Bearer|Basic)[ \t]+)[\w+./~=-]{6,}/gi, '$1' + mask)
      .replace(provider, mask);
  }).join('\n');
}
