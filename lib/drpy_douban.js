/**
 * 豆瓣推荐 / 豆瓣评分榜单（drpy2 爬虫）  v3  2026-12-25
 *
 * 为什么重写：
 *   旧版分类筛选项和翻页走 https://m.douban.com/rexxar/api/v2/{movie|tv}/recommend，
 *   该接口现在未登录一律返回 {"items":[], ...}（只有 items 空数组 + filters），
 *   所以点任何筛选标签 / 翻第 2 页都是空白。
 *
 * 现在的主接口（实测 2026-12-25 全部 200）：
 *   https://movie.douban.com/j/search_subjects?type=movie&tag=热门&sort=recommend&page_limit=20&page_start=0
 *     → {"subjects":[{id,title,rate,url,cover,cover_x,cover_y,is_new,playable,episodes_info}]}
 *   特点：一个接口覆盖全部标签、支持 page_start 真分页、域名是 movie.douban.com（和 m.douban.com 互为备份）
 *   已验证有数据的标签：
 *     电影：热门 / 最新 / 豆瓣高分 / 冷门佳片 / 华语 / 欧美 / 韩国 / 日本 / 治愈
 *     剧集：热门 / 国产剧 / 美剧 / 英剧 / 韩剧 / 日剧 / 纪录片 / 综艺 / 日本动画
 *     （动作、喜剧、爱情、科幻、悬疑、恐怖 这几个类型标签该接口返回 0 条，所以不做成筛选项）
 *   sort：recommend=热门推荐，rank=评分排序，time=最新
 *
 * 兜底接口（主接口挂了才用）：
 *   https://m.douban.com/rexxar/api/v2/subject_collection/{id}/items?start=&count=
 *   可用集合：movie_hot_gaia movie_top250 movie_showing movie_weekly_best movie_classic
 *            tv_hot tv_domestic tv_american tv_japanese tv_korean tv_variety_show
 *            tv_animation tv_documentary
 *   ★ 集合接口的 start 分页是有效的（实测 start=20 返回的是第 21 条起）
 *
 * 二级（详情页）：
 *   1) 条目信息：https://m.douban.com/rexxar/api/v2/{movie|tv}/{id}  → title/pic.large/intro/rating/year/countries
 *   2) 顺手去 3 个采集站按片名搜索，把找到的播放地址直接放进播放列表，点开就能看
 *      （豆瓣自己不放正片，用户不必再手动去别的站点搜一遍）
 *
 * ★ drpy2 运行时铁律（对照 lib/drpy2.min.js 源码逐条确认过）：
 *   - homeVod 走 homeVodParse，取 rule.推荐；没有 推荐 字段直接 return "{}" → 必须写 推荐: '*'
 *   - homeVodParse 直接 eval 一级的 js（没有声明 MY_CATE / MY_PAGE / MY_FL），
 *     所以首页分支里必须先 typeof 判断再取值，否则 ReferenceError 整页空白
 *   - categoryParse 里 url 只替换 fyclass / fypage；筛选值在 一级 里用 MY_FL 读
 *   - setResult 只保留 url/title/desc/img（转成 vod_id/vod_name/vod_remarks/vod_pic）
 *   - 二级必须自己设置 VOD 对象
 *   - init 里 ext 带 ?mode=xxx 时，drpy2 会把查询串塞进 rule.params，
 *     所以同一个 js 文件可以被两个站点复用出不同首页（推荐首页 / 评分榜单）
 *
 * config.json 的 sites 里加（两个站，同一个 ext，靠 ?mode= 区分）：
 *   { "key":"豆瓣","name":"🔥豆瓣｜推荐首页","type":3,
 *     "api":"https://cdn.jsdelivr.net/gh/chenbradley707-bit/bx@master/lib/drpy2.min.js",
 *     "ext":"https://cdn.jsdelivr.net/gh/chenbradley707-bit/bx@master/lib/drpy_douban.js",
 *     "searchable":0,"changeable":1,"quickSearch":0,"filterable":1 }
 *   { "key":"豆瓣榜单","name":"⭐豆瓣｜评分榜单","type":3,
 *     "api":"...同上...",
 *     "ext":"...同上...?mode=top",
 *     "searchable":0,"quickSearch":0,"filterable":1 }
 */

var rule = {
    title: '豆瓣榜单',
    host: 'https://movie.douban.com',
    homeUrl: 'https://movie.douban.com/j/search_subjects?type=movie&tag=%E7%83%AD%E9%97%A8&sort=recommend&page_limit=20&page_start=0',
    // categoryParse 只认 fyclass / fypage，真实地址在 一级 的 js 里自己拼
    url: 'https://movie.douban.com/j/search_subjects?type=fyclass&tag=tag&sort=recommend&page_limit=20&page_start=0',
    headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
        'Referer': 'https://movie.douban.com/'
    },
    timeout: 15000,
    searchable: 0,
    filterable: 1,

    // 首页推荐：* = 复用 一级 的代码（漏了这句首页必然空白）
    推荐: '*',

    class_name: '电影&剧集&综艺&动画',
    class_url: 'movie&tv&variety&anime',

    filter: {
        "movie": [{
            "key": "tag", "name": "标签", "value": [
                { "n": "热门", "v": "热门" },
                { "n": "最新", "v": "最新" },
                { "n": "豆瓣高分", "v": "豆瓣高分" },
                { "n": "冷门佳片", "v": "冷门佳片" },
                { "n": "华语", "v": "华语" },
                { "n": "欧美", "v": "欧美" },
                { "n": "韩国", "v": "韩国" },
                { "n": "日本", "v": "日本" },
                { "n": "治愈", "v": "治愈" }
            ]
        }],
        "tv": [{
            "key": "tag", "name": "标签", "value": [
                { "n": "热门", "v": "热门" },
                { "n": "国产剧", "v": "国产剧" },
                { "n": "美剧", "v": "美剧" },
                { "n": "英剧", "v": "英剧" },
                { "n": "韩剧", "v": "韩剧" },
                { "n": "日剧", "v": "日剧" },
                { "n": "纪录片", "v": "纪录片" }
            ]
        }]
    },

    一级: `js:
        var H = 'https://movie.douban.com';
        var MH = 'https://m.douban.com';
        var UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
        var hdr = {
            'User-Agent': UA,
            'Referer': 'https://movie.douban.com/',
            // 带一个 bid cookie：豆瓣对完全没有 cookie 的 rexxar 请求更容易返回 403
            'Cookie': 'bid=douban_tvbox_bid'
        };
        var mhdr = {
            'User-Agent': UA,
            'Referer': 'https://m.douban.com/',
            'Cookie': 'bid=douban_tvbox_bid'
        };
        var d = [];

        // ---------- 分类/标签 -> 接口参数 ----------
        // cate: movie(电影) / tv(剧集) / variety(综艺) / anime(动画)
        var cate = 'movie';
        try { if (typeof MY_CATE !== 'undefined' && MY_CATE) { cate = String(MY_CATE); } } catch (e) { cate = 'movie'; }
        if (cate !== 'tv' && cate !== 'variety' && cate !== 'anime') { cate = 'movie'; }
        // search_subjects 只有 movie / tv 两种 type，综艺和动画都归到 tv，靠 tag 区分
        var type = (cate === 'movie') ? 'movie' : 'tv';

        var pg = 1;
        try {
            if (typeof MY_PAGE !== 'undefined' && MY_PAGE) { pg = parseInt(MY_PAGE, 10) || 1; }
        } catch (e) { pg = 1; }
        if (pg < 1) { pg = 1; }
        var start = (pg - 1) * 20;

        // 默认标签：综艺 / 动画 只有唯一标签，其余默认「热门」
        var defTag = '热门';
        if (cate === 'variety') { defTag = '综艺'; }
        if (cate === 'anime') { defTag = '日本动画'; }

        var tag = defTag;
        try {
            if (typeof MY_FL !== 'undefined' && MY_FL) {
                if (typeof MY_FL === 'object' && MY_FL.tag) { tag = String(MY_FL.tag); }
                else if (typeof MY_FL === 'string' && MY_FL) { tag = String(MY_FL); }
            }
        } catch (e) { tag = defTag; }
        if (!tag) { tag = defTag; }
        // 防止「剧集分类拿到电影标签」这类脏数据
        if (cate === 'variety') { tag = '综艺'; }
        if (cate === 'anime') { tag = '日本动画'; }

        // sort：豆瓣高分=按评分，最新=按时间，其余按推荐
        function sortOf(t) {
            if (t === '豆瓣高分') { return 'rank'; }
            if (t === '最新') { return 'time'; }
            return 'recommend';
        }

        // 主接口地址
        function searchUrl(tp, t, st, sd) {
            return H + '/j/search_subjects?type=' + tp
                + '&tag=' + encodeURIComponent(t)
                + '&sort=' + sd
                + '&page_limit=20'
                + '&page_start=' + st;
        }

        // 兜底：标签 -> 豆瓣集合 id（集合接口都有数据，且支持 start 分页）
        function collectionOf(c, t) {
            if (c === 'movie') {
                if (t === '豆瓣高分') { return 'movie_top250'; }
                if (t === '最新') { return 'movie_showing'; }
                if (t === '冷门佳片') { return 'movie_classic'; }
                return 'movie_hot_gaia';
            }
            if (c === 'variety') { return 'tv_variety_show'; }
            if (c === 'anime') { return 'tv_animation'; }
            if (t === '国产剧') { return 'tv_domestic'; }
            if (t === '美剧' || t === '英剧') { return 'tv_american'; }
            if (t === '韩剧') { return 'tv_korean'; }
            if (t === '日剧') { return 'tv_japanese'; }
            if (t === '纪录片') { return 'tv_documentary'; }
            return 'tv_hot';
        }

        // 豆瓣的小海报换成中图，电视上不糊
        function bigPic(u) {
            if (!u) { return ''; }
            u = String(u).replace(/^http:/, 'https:');
            u = u.replace('/s_ratio_poster/', '/m_ratio_poster/');
            u = u.replace('/view/photo/s/', '/view/photo/m_');
            return u;
        }

        // 搜不到图时留空（TVBox 会显示默认灰块），比给一个加载失败的地址干净
        var NO_PIC = '';

        function push(item) {
            if (!item || !item.title) { return; }
            d.push(item);
        }

        // 解析 search_subjects 的 subjects[]
        function pushSubjects(list, tagDesc) {
            if (!list) { return; }
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                if (!it || !it.title) { continue; }
                var rate = it.rate ? String(it.rate) : '';
                var extra = '';
                if (it.episodes_info) { extra = ' · ' + it.episodes_info; }
                else if (it.is_new) { extra = ' · 新上榜'; }
                push({
                    title: String(it.title),
                    desc: (tagDesc ? tagDesc + ' · ' : '') + (rate ? '豆瓣 ' + rate + ' 分' : '暂无评分') + extra,
                    img: bigPic(it.cover) || NO_PIC,
                    url: 'https://movie.douban.com/subject/' + it.id + '/'
                });
            }
        }

        // 解析 subject_collection_items[]
        function pushCollection(list, tagDesc) {
            if (!list) { return; }
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                if (!it || !it.title) { continue; }
                var rate = (it.rating && it.rating.value) ? it.rating.value : '';
                var pic = '';
                if (it.pic && it.pic.normal) { pic = it.pic.normal; }
                else if (it.cover && it.cover.url) { pic = it.cover.url; }
                else if (it.pic && it.pic.large) { pic = it.pic.large; }
                var sub = it.card_subtitle ? ' · ' + it.card_subtitle : '';
                push({
                    title: String(it.title),
                    desc: (tagDesc ? tagDesc + ' · ' : '') + (rate ? '豆瓣 ' + rate + ' 分' : '暂无评分') + sub,
                    img: bigPic(pic) || NO_PIC,
                    url: it.url ? String(it.url).replace(/^http:/, 'https:')
                        : ('https://movie.douban.com/subject/' + (it.id || '') + '/')
                });
            }
        }

        function pickList(jo) {
            if (!jo) { return []; }
            if (jo.subjects) { return jo.subjects; }
            if (jo.subject_collection_items) { return jo.subject_collection_items; }
            if (jo.items) { return jo.items; }
            return [];
        }

        // 请求 + 解析：失败重试 2 次（TVBox 端豆瓣偶尔「连接被关闭」）
        function getJson(u, hdrs) {
            for (var t = 0; t < 2; t++) {
                try {
                    var txt = request(u, { headers: hdrs, timeout: 15000 });
                    if (!txt) { continue; }
                    var jo = JSON.parse(txt);
                    if (jo && pickList(jo).length > 0) { return jo; }
                } catch (e) {
                    log('[豆瓣] 请求失败(' + (t + 1) + ')：' + u + ' ' + e);
                }
            }
            return null;
        }

        // 主接口 -> 兜底集合接口
        function load(c, tp, t, st, sd) {
            var jo = getJson(searchUrl(tp, t, st, sd), hdr);
            if (jo) { pushSubjects(pickList(jo), t); return true; }
            // 主接口没数据：用同分类的集合榜单兜底（宁可有内容，也不留空白页）
            var coll = collectionOf(c, t);
            if (coll) {
                log('[豆瓣] 主接口无数据，改用集合 ' + coll);
                jo = getJson(MH + '/rexxar/api/v2/subject_collection/' + coll + '/items?start=' + st + '&count=20', mhdr);
                if (jo) { pushCollection(pickList(jo), t); return true; }
            }
            return false;
        }

        // ---------- 首页 ----------
        // 两个站共用一个 js：ext 带 ?mode=top 的是「评分榜单」，否则「推荐首页」
        // 注意 drpy2 的 init：ext 里的查询串会被 getQuery 拆开，只把「值」塞进 rule.params，
        // 也就是 ext=...drpy_douban.js?mode=top 时 rule.params === "top"（不是 "mode=top"），两种都兼容。
        function modeOf() {
            try {
                if (typeof rule !== 'undefined' && rule && rule.params) {
                    var p = String(rule.params).trim();
                    if (/^top$/i.test(p) || /mode=top/i.test(p) || /[?&]top\b/i.test(p)) { return 'top'; }
                }
            } catch (e) { }
            return 'rec';
        }

        var isHome = true;
        try { isHome = (typeof MY_CATE === 'undefined' || !MY_CATE); } catch (e) { isHome = true; }

        if (isHome) {
            var mode = modeOf();
            if (mode === 'top') {
                // 评分榜单：电影按评分 + 剧集按评分
                load('movie', 'movie', '豆瓣高分', 0, 'rank');
                load('tv', 'tv', '热门', 0, 'rank');
            } else {
                // 推荐首页：热门电影 + 热门剧集
                load('movie', 'movie', '热门', 0, 'recommend');
                load('tv', 'tv', '热门', 0, 'recommend');
            }
        } else {
            // ---------- 分类页 ----------
            load(cate, type, tag, start, sortOf(tag));
        }

        // 去重（首页两个接口偶尔有同名条目）
        var seen = {};
        var out = [];
        for (var k = 0; k < d.length; k++) {
            var key = d[k].title + '|' + d[k].url;
            if (seen[key]) { continue; }
            seen[key] = 1;
            out.push(d[k]);
        }

        if (out.length === 0) {
            log('[豆瓣] 没有取到数据，检查设备能不能访问 movie.douban.com / m.douban.com');
        }
        setResult(out);
    `,

    二级: `js:
        // 豆瓣不放正片，所以二级做两件事：
        //   1) 取条目信息（简介/海报/评分/年份）
        //   2) 顺手去几个采集站按片名搜一遍，把能播的地址直接放进播放列表
        var raw = String(input || '');
        var sid = '';
        var m = raw.match(/subject\\/(\\d{5,})/);
        if (!m) { m = raw.match(/(?:movie|tv|subject)\\/(\\d{5,})/); }
        if (!m) { m = raw.match(/(\\d{5,})/); }
        if (m) { sid = m[1]; }

        var kind = '';
        if (/\\/tv\\//.test(raw) || /dispatch\\/tv/.test(raw)) { kind = 'tv'; }
        else if (/\\/movie\\//.test(raw) || /dispatch\\/movie/.test(raw)) { kind = 'movie'; }

        var UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
        var mhdr = {
            'User-Agent': UA,
            'Referer': 'https://m.douban.com/',
            'Cookie': 'bid=douban_tvbox_bid'
        };

        var name = '';
        var text = '';
        var pic = '';
        var rate = '';
        var year = '';
        var area = '';
        var actor = '';
        var director = '';
        var jo = null;

        // 豆瓣的 actors / directors 有时是字符串数组，有时是 [{name:...}] 对象数组
        function names(list, max) {
            var out = [];
            if (!list || !list.length) { return ''; }
            for (var i = 0; i < list.length && out.length < max; i++) {
                var x = list[i];
                if (!x) { continue; }
                var s = (typeof x === 'string') ? x : (x.name || '');
                if (s) { out.push(String(s)); }
            }
            return out.join(' ');
        }

        function takeSubject(o) {
            if (!o || !o.title) { return null; }
            name = String(o.title);
            if (o.pic && o.pic.large) { pic = String(o.pic.large); }
            else if (o.pic && o.pic.normal) { pic = String(o.pic.normal); }
            else if (o.cover_url) { pic = String(o.cover_url); }
            if (o.intro) { text = String(o.intro); }
            if (!text && o.card_subtitle) { text = String(o.card_subtitle); }
            if (o.rating && o.rating.value) { rate = String(o.rating.value); }
            if (o.year) { year = String(o.year); }
            if (o.countries && o.countries.length) { area = names(o.countries, 3); }
            if (o.actors && o.actors.length) { actor = names(o.actors, 6); }
            if (o.directors && o.directors.length) { director = names(o.directors, 3); }
            return o;
        }

        function fetchSubject(k) {
            var u = 'https://m.douban.com/rexxar/api/v2/' + k + '/' + sid;
            for (var t = 0; t < 2; t++) {
                try {
                    var txt = request(u, { headers: mhdr, timeout: 12000 });
                    if (!txt) { continue; }
                    var o = JSON.parse(txt);
                    var r = takeSubject(o);
                    if (r) { return r; }
                } catch (e) {
                    log('[豆瓣] 二级 ' + k + ' 第' + (t + 1) + '次失败：' + e);
                }
            }
            return null;
        }

        if (!sid) {
            name = raw;
        } else {
            var kinds = kind ? [kind] : ['movie', 'tv'];
            for (var i = 0; i < kinds.length && !jo; i++) { jo = fetchSubject(kinds[i]); }
        }
        if (!name) { name = raw; }

        // ---------- 去采集站按片名找正片 ----------
        // 按「搜索速度 + 命中率」排序，命中一个就停；已剔除关闭搜索接口的站
        // （牛牛/闪电/天涯/OK/WSY 现在对 wd= 返回"暂不支持搜索"，放在这里只是白等 8 秒）
        var SPIDERS = [
            ['🔥暴风', 'https://apibfzy.com/api.php/provide/vod/'],
            ['🌸量子', 'https://lzzyapi.com/api.php/provide/vod/'],
            ['📦巨量', 'https://api.juliang.live/api/provide/vod/'],
            ['📺吉吉', 'https://caiji.jjzyapi.com/api.php/provide/vod/']
        ];

        // 片名归一化：去掉副标题、季数、标点，方便匹配
        function normName(s) {
            s = String(s || '');
            s = s.replace(/[（(].*?[)）]/g, '');
            s = s.replace(/第[一二三四五六七八九十0-9]+季/g, '');
            s = s.replace(/[\\s:：·・,，.。!！?？'"“”‘’\\-—_\\/\\\\|]/g, '');
            return s.toLowerCase();
        }

        var want = normName(name);
        var playFrom = [];
        var playUrl = [];
        var gotSrc = false;

        function findVod() {
            for (var s = 0; s < SPIDERS.length && !gotSrc; s++) {
                try {
                    var api = SPIDERS[s][1] + '?ac=videolist&wd=' + encodeURIComponent(name) + '&pg=1';
                    var txt = request(api, { headers: { 'User-Agent': UA }, timeout: 6000 });
                    if (!txt) { continue; }
                    var o = JSON.parse(txt);
                    var list = o.list || [];
                    if (!list.length) { continue; }
                    // 优先同名，其次标题包含片名，最后退第一条
                    var best = null;
                    for (var i = 0; i < list.length; i++) {
                        var vn = normName(list[i].vod_name);
                        if (!vn) { continue; }
                        if (vn === want) { best = list[i]; break; }
                        if (!best && want && vn.indexOf(want) > -1) { best = list[i]; }
                    }
                    if (!best) { best = list[0]; }
                    if (!best || !best.vod_play_url) { continue; }
                    // maccms 的播放地址格式：线路名$$$线路名  第1集$url#第2集$url
                    var froms = String(best.vod_play_from || '片源').split('$$$');
                    var urls = String(best.vod_play_url).split('$$$');
                    for (var f = 0; f < froms.length && f < urls.length; f++) {
                        if (!urls[f]) { continue; }
                        playFrom.push(SPIDERS[s][0] + '-' + froms[f]);
                        playUrl.push(urls[f]);
                        gotSrc = true;
                    }
                    log('[豆瓣] 片源命中：' + SPIDERS[s][0] + ' / ' + best.vod_name);
                } catch (e) {
                    log('[豆瓣] 采集站 ' + SPIDERS[s][0] + ' 失败：' + e);
                }
            }
        }

        if (name) { findVod(); }

        if (!gotSrc) {
            // 没搜到正片：给出「去搜索」提示，同时保留豆瓣条目页地址
            playFrom.push('提示');
            playUrl.push('本条目不提供正片_点右上角搜索片名$https://movie.douban.com/subject/' + (sid || '') + '/');
        }

        VOD = {
            vod_id: sid || raw,
            vod_name: name || raw,
            vod_pic: pic,
            vod_year: year,
            vod_area: area,
            vod_actor: actor,
            vod_director: director,
            vod_remarks: rate ? '豆瓣 ' + rate + ' 分' : '豆瓣条目',
            vod_content: text || '豆瓣只提供评分和榜单，不提供正片。已自动在采集站搜索同名片源。',
            vod_play_from: playFrom.join('$$$'),
            vod_play_url: playUrl.join('$$$')
        };
    `
};
