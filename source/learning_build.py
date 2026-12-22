"""Copy intact, browser-only DITR learning assets into the common site build."""
import shutil
from pathlib import Path


def build_learning(source: Path, output: Path, *, include_preview: bool = True) -> None:
    app = source / 'learning'
    dest = output / 'learn'
    if not (app / 'index.html').is_file():
        raise FileNotFoundError('Missing DITR learning source/index.html')
    # Allow repeat builds without stale files. This path is reserved for the
    # learning app, and its contents never overlap the programme catalogue.
    if dest.exists():
        shutil.rmtree(dest)
    # The original direct-media design demo is only for private design review.
    # Do not ship the demo file or route on the separate public-domain build.
    shutil.copytree(app, dest, ignore=(None if include_preview else shutil.ignore_patterns('player-preview')))
    # Owner-only comparison flag is deliberately absent from production HTML.
    # Keep the source template portable and unmarked; never export the private
    # output as the official public-domain build.
    if include_preview:
        index = dest / 'index.html'
        markup = index.read_text(encoding='utf-8')
        assert '<html lang="en">' in markup and 'data-private-crop-preview' not in markup
        index.write_text(markup.replace('<html lang="en">', '<html lang="en" data-private-crop-preview>', 1), encoding='utf-8')
