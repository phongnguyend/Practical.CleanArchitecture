"""Capture the default screen, resolving multi-display simulator ambiguity."""
import re
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory


def _capture(simulator, path, timeout):
    command = ["xcrun", "simctl", "io", simulator, "screenshot"]
    result = subprocess.run([*command, str(path)], capture_output=True, text=True, timeout=timeout)
    if result.returncode == 0:
        return
    message = result.stderr + result.stdout
    primary = re.search(r"--display=(\d+)\s+[^\n]*\(primary\)", message)
    if not primary:
        print(message, file=sys.stderr)
        result.check_returncode()
    subprocess.run([*command, f"--display={primary[1]}", str(path)], check=True, timeout=timeout)


def capture(simulator, path):
    """Publish only complete screenshots. A slow simulator must not fail a test."""
    path = Path(path)
    try:
        with TemporaryDirectory(dir=path.parent) as directory:
            image = Path(directory) / path.name
            for timeout in (15, 30):
                try:
                    _capture(simulator, image, timeout)
                except subprocess.TimeoutExpired:
                    if timeout == 30:
                        raise
                    print(f"::warning::Capture of {path.name} timed out. Retrying once.", flush=True)
                    image.unlink(missing_ok=True)
                    continue
                image.replace(path)
                return
    except (OSError, subprocess.SubprocessError) as error:
        print(f"::warning::Skipping {path.name}: {error}", flush=True)


if __name__ == "__main__":
    capture(sys.argv[1], sys.argv[2])
