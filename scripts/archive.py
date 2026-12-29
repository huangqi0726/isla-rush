"""Build clean Windows play and full-source ZIPs after npm run verify."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import subprocess
from tempfile import TemporaryDirectory
import shutil

root = Path(__file__).resolve().parents[1]
release = root / "release"
release.mkdir(exist_ok=True)
play = ["启动游戏.cmd", "开始游玩.txt", "scripts/play.mjs", "portable/ISLA-RUSH.html"]
tracked = None
if (root / ".git").exists() and shutil.which("git"):
    manifest = subprocess.check_output(["git", "ls-files", "-z"], cwd=root)
    tracked = set(manifest.decode("utf-8").split("\0"))

extra = ["README.md", "index.html", "package.json", "package-lock.json",
         "docs/LICENSE", "docs/.nojekyll", "vite.config.ts", "tsconfig.json", ".prettierrc.json", ".gitignore", ".gitattributes", "AGENTS.md", "LICENSE"]
for folder in ["src", "public", "test", "docs", "scripts"]:
    for p in (root / folder).rglob("*"):
        if (p.is_file() and not p.is_symlink() and "__pycache__" not in p.parts
                and p.suffix.lower() in {".ts", ".css", ".mjs", ".py", ".md", ".html",
                                         ".svg", ".jpg", ".webp", ".png", ".mp3", ".txt", ".json", ".woff2", ".js"}):
            relative = p.relative_to(root).as_posix()
            if tracked is None or relative in tracked:
                extra.append(relative)
for name, files in [("ISLA-RUSH-Play", play), ("ISLA-RUSH", play + extra)]:
    output = release / (name + ".zip")
    temp = output.with_suffix(".tmp")
    prefix = "ISLA-RUSH/"
    with ZipFile(temp, "w", ZIP_DEFLATED, compresslevel=6) as archive:
        for path in sorted(set(files)):
            archive.write(root / path, prefix + path)
    with ZipFile(temp) as verify:
        assert verify.testzip() is None
        assert set(verify.namelist()) == {prefix + p for p in files}
        for p in play:
            assert verify.read(prefix + p) == (root / p).read_bytes()
        if name.endswith("Play") and shutil.which("node"):
            with TemporaryDirectory(prefix="风屿 飞驰 ") as tmp:
                verify.extractall(tmp)
                target = Path(tmp) / "ISLA-RUSH"
                cmd = (target / play[0]).read_bytes()
                assert b"\r\n" in cmd and cmd.startswith(b"@echo off")
                subprocess.run(["node", str(target / "scripts/play.mjs"), "--check"], cwd=tmp, check=True)
    temp.replace(output)
    print(output.name, len(set(files)), output.stat().st_size)
