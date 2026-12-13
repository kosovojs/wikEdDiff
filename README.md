# wikEd diff — revision history

Full edit history of [User:Cacycle/diff.js](https://en.wikipedia.org/wiki/User:Cacycle/diff.js),
the wikEd diff library by [Cacycle](https://en.wikipedia.org/wiki/User:Cacycle):
a word-based diff with block move detection, used by wikEd and other Wikipedia tools.

Each commit is one Wikipedia revision (2006–2025), with the original author, timestamp and
edit summary. The commit message links the revision (`oldid`).

## Rebuild

```sh
uv run --with requests scripts/fetch_history.py --page "User:Cacycle/diff.js" --db revisions.db
uv run scripts/history_to_git.py --db revisions.db --repo out --filename diff.js
```

Set `WIKI_USER_AGENT` to a UA with your contact info (per the
[Wikimedia User-Agent policy](https://meta.wikimedia.org/wiki/User-Agent_policy)).

## License

See [LICENSE](LICENSE). `diff.js` is public domain (author's dedication); a few later
dark-mode CSS tweaks by Izno and Pppery fall under Wikipedia's CC BY-SA 4.0.
