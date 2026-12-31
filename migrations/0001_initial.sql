CREATE TABLE IF NOT EXISTS pages (
 id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL UNIQUE, domain TEXT NOT NULL,
 title TEXT, description TEXT, content TEXT, language TEXT, status_code INTEGER,
 content_hash TEXT, first_seen_at TEXT NOT NULL DEFAULT(datetime('now')),
 last_crawled_at TEXT, last_changed_at TEXT, crawl_status TEXT DEFAULT 'discovered', error TEXT
);
CREATE INDEX IF NOT EXISTS idx_pages_domain ON pages(domain);
CREATE TABLE IF NOT EXISTS crawl_queue (
 id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT NOT NULL UNIQUE, priority INTEGER DEFAULT 0,
 discovered_from TEXT, queued_at TEXT DEFAULT(datetime('now')), attempts INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_queue_priority ON crawl_queue(priority DESC, queued_at ASC);
CREATE TABLE IF NOT EXISTS robots_cache (
 origin TEXT PRIMARY KEY, body TEXT NOT NULL, fetched_at TEXT DEFAULT(datetime('now'))
);
CREATE VIRTUAL TABLE IF NOT EXISTS pages_fts USING fts5(url UNINDEXED,title,description,content,tokenize='unicode61 remove_diacritics 2');
CREATE TRIGGER IF NOT EXISTS pages_fts_insert AFTER INSERT ON pages BEGIN
 INSERT INTO pages_fts(rowid,url,title,description,content) VALUES(new.id,new.url,coalesce(new.title,''),coalesce(new.description,''),coalesce(new.content,''));
END;
CREATE TRIGGER IF NOT EXISTS pages_fts_update AFTER UPDATE ON pages BEGIN
 DELETE FROM pages_fts WHERE rowid=old.id;
 INSERT INTO pages_fts(rowid,url,title,description,content) VALUES(new.id,new.url,coalesce(new.title,''),coalesce(new.description,''),coalesce(new.content,''));
END;
INSERT OR IGNORE INTO crawl_queue(url,priority,discovered_from) VALUES
('https://www.wikipedia.org/',100,'seed'),('https://www.w3.org/',90,'seed'),
('https://developer.mozilla.org/',90,'seed'),('https://www.bbc.com/',80,'seed'),
('https://www.nasa.gov/',80,'seed'),('https://www.un.org/',80,'seed');
