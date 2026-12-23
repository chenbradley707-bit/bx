/**
 * 豆瓣榜单 / 豆瓣首页推荐（drpy2）
 *
 * 解决的问题：
 *   采集站只有“最新更新”，想挑好片只能翻。这个爬虫从豆瓣公开 JSON 接口取
 *   正在热映 / 热门电影 / 热门剧集 / 高分榜 的条目和评分，点进去按片名
 *   到采集站找片源播放。
 *
 * 接口说明（2026-12-21 实测全部 200，需带 Referer: https://m.douban.com/）：
 *   1) https://m.douban.com/rexxar/api/v2/subject_collection/movie_showing/items?start=0&count=18&loc_id=108288
 *      → {"subject_collection_items":[{title, rating:{value}, pic:{normal}, cover:{url}, url, ...}]}
 *   2) https://m.douban.com/rexxar/api/v2/subject_collection/movie_hot_gaia/items?start=0&count=18
 *      → 热门电影（total 359）
 *   3) https://m.douban.com/rexxar/api/v2/subject_collection/tv_hot/items?start=0&count=18
 *      → 热门剧集
 *   4) https://m.douban.com/rexxar/api/v2/movie/recommend?refresh=0&start=0&count=20&selected_categories={}&uncollect=false&tags=热门
 *      → {"items":[{title, rating:{value}, pic:{normal}, ...}]}（标签可换：豆瓣高分/冷门佳片/华语/欧美/日本/韩国）
 *   5) https://m.douban.com/rexxar/api/v2/tv/recommend?...&tags=热门（国产剧/欧美剧/日剧/韩剧/纪录片）
 *
 * ★ drpy2 运行时铁律（对照 drpy2.min.js 源码确认，写错就一定空白）：
 *   - homeVod 走 homeVodParse：取 rule.推荐，没有 推荐 字段就直接 return "{}"
 *     → 所以必须写 推荐: '*'（* 表示复用 一级 的代码）
 *   - category 走 categoryParse：url 里只认 fyclass(tid) 和 fypage(pg) 两个占位符，
 *     筛选值 fl 只有在写了 rule.filter_url 时才会用 cheerio.jinja2(url,{fl:fl}) 渲染
 *     → 所以筛选标签必须在 一级 的 js 里用 MY_FL 读取，不能靠 url 里的自定义占位符
 *   - 一级 js 里可用：MY_CATE(分类id)、MY_PAGE(页码)、MY_URL、MY_FL(筛选值对象)
 *   - setResult 只保留 url / title / desc / img
 *   - 二级必须设置 VOD
 *
 * config.json 的 sites 里加（地址走 jsdelivr 加速）：
 *   {
 *     "key": "豆瓣榜单",
 *     "name": "⭐豆瓣｜评分榜单(爬虫)",
 *     "type": 3,
 *     "api": "https://cdn.jsdelivr.net/gh/chenbradley707-bit/bx@master/lib/drpy2.min.js",
 *     "ext": "https://cdn.jsdelivr.net/gh/chenbradley707-bit/bx@master/lib/drpy_douban.js",
 *     "searchable": 0,
 *     "quickSearch": 0,
 *     "filterable": 1
 *   }
 */

var rule = {
    title: '豆瓣榜单',
    host: 'https://m.douban.com',
    homeUrl: 'https://m.douban.com/rexxar/api/v2/subject_collection/movie_hot_gaia/items?start=0&count=18',
    // categoryParse 只认 fyclass / fypage；真实请求地址在 一级 的 js 里自己拼
    url: 'https://m.douban.com/rexxar/api/v2/fyclass/fyclass',
    headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
        'Referer': 'https://m.douban.com/'
    },
    timeout: 15000,
    searchable: 0,
    filterable: 1,

    // 首页推荐：* 表示复用 一级 的代码（不写这句，首页就是空的）
    推荐: '*',

    // 分类：movie=电影、tv=剧集。综艺/动画豆瓣没有独立集合，归到 tv 里
    class_name: '电影&剧集&综艺&动画',
    class_url: 'movie&tv&tv&tv',

    filter: {
        "movie": [{
            "key": "tag", "name": "标签", "value": [
                { "n": "热门", "v": "热门" },
                { "n": "最新", "v": "最新" },
                { "n": "豆瓣高分", "v": "豆瓣高分" },
                { "n": "冷门佳片", "v": "冷门佳片" },
                { "n": "华语", "v": "华语" },
                { "n": "欧美", "v": "欧美" },
                { "n": "日本", "v": "日本" },
                { "n": "韩国", "v": "韩国" }
            ]
        }],
        "tv": [{
            "key": "tag", "name": "标签", "value": [
                { "n": "热门", "v": "热门" },
                { "n": "最新", "v": "最新" },
                { "n": "国产剧", "v": "国产剧" },
                { "n": "欧美剧", "v": "欧美剧" },
                { "n": "日剧", "v": "日剧" },
                { "n": "韩剧", "v": "韩剧" },
                { "n": "纪录片", "v": "纪录片" }
            ]
        }]
    },

    一级: `js:
        var H = 'https://m.douban.com';
        var hdr = {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
            'Referer': 'https://m.douban.com/'
        };
        var d = [];

        // 统一从豆瓣 v2 接口的两种数据结构里取列表
        //   集合型：subject_collection_items
        //   推荐型：items
        function pickList(jo) {
            if (!jo) { return []; }
            if (jo.subject_collection_items) { return jo.subject_collection_items; }
            if (jo.items) { return jo.items; }
            return [];
        }

        // 拼一行展示数据：片名 + 评分 + 海报
        function pushAll(list, tagDesc) {
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                if (!it || !it.title) { continue; }
                var rate = (it.rating && it.rating.value) ? it.rating.value : '';
                var pic = '';
                if (it.pic && it.pic.normal) { pic = it.pic.normal; }
                else if (it.cover && it.cover.url) { pic = it.cover.url; }
                var actors = '';
                if (it.card_subtitle) { actors = ' | ' + it.card_subtitle; }
                var desc = (tagDesc ? tagDesc + ' · ' : '') + (rate ? '豆瓣 ' + rate + ' 分' : '暂无评分') + actors;
                d.push({
                    title: it.title,
                    desc: desc,
                    img: pic,
                    // 二级直接用豆瓣条目地址：能看简介，也能在播放页「搜索」找片源。
                    // （drpy2 点标题/简介会自动去搜索，点「播放」才进二级）
                    url: it.url ? String(it.url).replace(/^http:/, 'https:') : it.title
                });
            }
        }

        // ★ 注意：首页(home)分支里 drpy2.min.js 并没有声明 MY_CATE / MY_PAGE / MY_FL，
        //   直接引用会抛 ReferenceError 导致整个 eval 失败（首页必然空白），
        //   所以一律用 typeof 判断后再取。
        // 分类有 movie / tv / 综艺 / 动画 四个：前两个走集合接口，后两个走推荐接口 + 对应标签
        var cate = (typeof MY_CATE !== 'undefined' && MY_CATE) ? String(MY_CATE) : 'movie';
        if (cate !== 'tv' && cate !== '综艺' && cate !== '动画') { cate = 'movie'; }
        // 豆瓣推荐接口只有 movie / tv 两大类型：综艺、动画都归到 tv，靠 tags 区分
        var type = (cate === 'movie') ? 'movie' : 'tv';

        var pg = (typeof MY_PAGE !== 'undefined' && MY_PAGE) ? parseInt(MY_PAGE) : 1;
        if (!pg || pg < 1) { pg = 1; }
        var start = (pg - 1) * 20;
        var count = 20;

        // 读筛选标签：drpy2 里 MY_FL 是筛选对象（cateObj.extend），tag 是 filter 里定义的 key
        var tag = '热门';
        try {
            if (typeof MY_FL !== 'undefined' && MY_FL) {
                if (typeof MY_FL === 'object' && MY_FL.tag) {
                    tag = String(MY_FL.tag);
                } else if (typeof MY_FL === 'string' && MY_FL) {
                    tag = MY_FL;
                }
            }
        } catch (e) { tag = '热门'; }

        // 第 1 页「热门」用集合接口（数据最稳）；「最新」直接走推荐接口的 tags=最新。
        // ★ 分页必须走推荐接口：集合接口会忽略 start，翻页永远返回第一批（实测 start=20 也返回第 1 批）
        if (cate === '综艺') { tag = '综艺'; }
        if (cate === '动画' && (tag === '热门' || tag === '')) { tag = '番剧'; }
        var useCollection = (pg === 1 && (cate === 'movie' || cate === 'tv') && (tag === '热门' || tag === ''));
        var api = '';
        if (useCollection) {
            // 集合型接口：数据量大、不需要 tags，最不容易翻车
            var coll = (type === 'tv') ? 'tv_hot' : 'movie_hot_gaia';
            api = H + '/rexxar/api/v2/subject_collection/' + coll + '/items?start=' + start + '&count=' + count;
        } else {
            // 推荐型接口：支持标签（豆瓣高分/华语/日剧/综艺/番剧…）
            api = H + '/rexxar/api/v2/' + type + '/recommend?refresh=0&start=' + start
                + '&count=' + count
                + '&selected_categories=' + encodeURIComponent('{}')
                + '&uncollect=false'
                + '&tags=' + encodeURIComponent(tag);
        }

        // 豆瓣接口偶尔会「连接被关闭」（实测同一地址连续请求会失败一两次），
        // 所以每个地址都重试，并且多个接口互为兜底，避免一次失败就整页空白。
        function fetchJson(u) {
            for (var t = 0; t < 3; t++) {
                try {
                    var txt = request(u, { headers: hdr, timeout: 15000 });
                    if (!txt) { continue; }
                    var jo = JSON.parse(txt);
                    if (jo && pickList(jo).length > 0) { return jo; }
                } catch (e) {
                    log('[豆瓣] 第' + (t + 1) + '次请求失败：' + e);
                }
            }
            return null;
        }

        var collName = (type === 'tv') ? 'tv_hot' : 'movie_hot_gaia';
        // 兜底顺序：主接口 → 集合接口 → 院线热映。
        // 只有「热门 / 最新」这种通用标签才用集合兜底，否则会串标签（点「韩剧」却冒出国产剧）
        var tryUrls = [];
        if (api) { tryUrls.push(api); }
        if (tag === '热门' || tag === '最新' || tag === '') {
            tryUrls.push(H + '/rexxar/api/v2/subject_collection/' + collName + '/items?start=' + start + '&count=' + count);
            if (type !== 'tv') {
                tryUrls.push(H + '/rexxar/api/v2/subject_collection/movie_showing/items?start=' + start + '&count=' + count + '&loc_id=108288');
            }
        }

        var jo = null;
        for (var u = 0; u < tryUrls.length; u++) {
            jo = fetchJson(tryUrls[u]);
            if (jo) { break; }
        }

        if (jo) {
            pushAll(pickList(jo), tag);
        } else {
            log('[豆瓣] 所有接口都没拿到数据，请检查网络能不能访问 m.douban.com');
        }

        setResult(d);
    `,

    二级: `js:
        // 豆瓣只提供评分和榜单，不提供正片。
        // input 是豆瓣条目地址（如 https://www.douban.com/doubanapp/dispatch/movie/37854570），
        // 取标题/海报/简介/评分，再把片名贴到「去搜索」里，方便在播放页一键找片源。
        // ★ movie.douban.com 网页版已改成 JS 渲染，直接抓 HTML 只有「载入中 ...」空壳
        //   （没有 title / og:title / v:summary），所以改走豆瓣 v2 JSON 接口：
        //   https://m.douban.com/rexxar/api/v2/{movie|tv}/{id}
        //   → title / pic.large / intro / rating.value / year，需 Referer: https://m.douban.com/

        var raw = String(input || '');
        // 从各种豆瓣地址里抠条目 id：dispatch/movie/xxx、subject/xxx、douban://douban.com/movie/xxx
        var sid = raw.match(/(?:subject|movie|tv)[\/=]([0-9]{5,})/);
        var subjectId = sid ? sid[1] : '';
        // 判断电影/剧集：地址里带 movie 当电影，带 tv 当剧集；判断不出来就两个都试
        var kind = '';
        if (/movie/i.test(raw)) { kind = 'movie'; }
        else if (/(?:tv|drama)/i.test(raw)) { kind = 'tv'; }

        var hdr = {
            'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
            'Referer': 'https://m.douban.com/'
        };

        var name = '';
        var text = '';
        var pic = '';
        var rate = '';
        var year = '';
        var jo = null;

        // 解析 v2 条目：只取需要的字段，字段缺失就跳过，不抛错
        function parseSubject(o) {
            if (!o || !o.title) { return null; }
            name = String(o.title);
            pic = '';
            if (o.pic && o.pic.large) { pic = o.pic.large; }
            else if (o.pic && o.pic.normal) { pic = o.pic.normal; }
            else if (o.cover_url) { pic = o.cover_url; }
            text = o.intro ? String(o.intro) : '';
            if (!text && o.card_subtitle) { text = String(o.card_subtitle); }
            if (o.rating && o.rating.value) { rate = String(o.rating.value); }
            year = o.year ? String(o.year) : '';
            return o;
        }

        // 接口偶尔「连接被关闭」（跟首页接口一样的毛病），每种类型重试 2 次
        function fetchSubject(k) {
            var u = 'https://m.douban.com/rexxar/api/v2/' + k + '/' + subjectId;
            for (var t = 0; t < 2; t++) {
                try {
                    var txt = request(u, { headers: hdr, timeout: 15000 });
                    if (!txt) { continue; }
                    var o = JSON.parse(txt);
                    if (parseSubject(o)) { return o; }
                } catch (e) {
                    log('[豆瓣] 二级 ' + k + ' 第' + (t + 1) + '次失败：' + e);
                }
            }
            return null;
        }

        if (!subjectId) {
            // 没有可识别的 id（比如历史数据里存的是片名）：直接拿它当片名去搜
            name = raw;
        } else {
            var kinds = kind ? [kind] : ['movie', 'tv'];
            for (var i = 0; i < kinds.length && !jo; i++) { jo = fetchSubject(kinds[i]); }
            if (!jo) { log('[豆瓣] 二级没取到条目信息，用地址兜底'); }
        }

        if (!name) {
            // 兜底：连片名都取不到时用地址，标题不影响搜索
            name = raw;
        }
        VOD = {
            vod_id: subjectId || raw,
            vod_name: name || raw,
            vod_pic: pic,
            vod_year: year,
            vod_area: (jo && jo.countries) ? jo.countries.join(' ') : '',
            vod_remarks: rate ? '豆瓣 ' + rate + ' 分' : '豆瓣条目',
            vod_content: text || '豆瓣只提供评分和榜单，不提供正片。用下面的「去搜索」在采集站里用片名找片源。',
            vod_play_from: '去搜索',
            vod_play_url: '用片名搜索$' + (name || raw)
        };
    `
};
