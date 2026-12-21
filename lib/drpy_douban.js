/**
 * 豆瓣榜单（drpy2）——按豆瓣评分挑片
 *
 * 解决的问题：
 *   采集站只有“最新更新”，想挑好片只能翻。这个爬虫从豆瓣公开 JSON 接口取
 *   热门电影 / 剧集 / 综艺 / 动画 / 冷门佳片 的榜单和评分，点进去按片名
 *   到采集站找片源播放。
 *
 * 接口说明：
 *   https://movie.douban.com/j/search_subjects?type=movie&tag=热门&page_limit=20&page_start=0
 *   公开、无需 key；但豆瓣对部分 IP 会 403 / 要求验证，失败时列表为空（不会报错崩掉）。
 *
 * drpy2 运行时约定（和 min.js 对得上）：
 *   - 列表页：MY_CATE(分类 id)、MY_PAGE(页码)、MY_URL
 *   - setResult 只保留 url / title / desc / img
 *   - 二级必须设置 VOD
 *
 * config.json 的 sites 里加：
 *   {
 *     "key": "豆瓣榜单",
 *     "name": "⭐豆瓣｜评分榜单(爬虫)",
 *     "type": 3,
 *     "api": "https://gitee.com/chensongbai/bx/raw/master/lib/drpy2.min.js",
 *     "ext": "https://gitee.com/chensongbai/bx/raw/master/lib/drpy_douban.js",
 *     "searchable": 0,
 *     "quickSearch": 0,
 *     "filterable": 1
 *   }
 */

var rule = {
    title: '豆瓣榜单',
    host: 'https://movie.douban.com',
    homeUrl: '/j/search_subjects?type=movie&tag=%E7%83%AD%E9%97%A8&page_limit=20&page_start=0',
    url: '/j/search_subjects?type=fyclass&tag=fyfilter&page_limit=20&page_start=fypage',
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://movie.douban.com/'
    },
    timeout: 15000,
    searchable: 0,
    filterable: 1,
    // class_url 用 type 值（movie/tv），fyfilter 用标签
    class_name: '电影&剧集&综艺&动画',
    class_url: 'movie&tv&tv&tv',
    filter: {
        "movie": [{
            "key": "tag", "name": "标签", "value": [
                { "n": "热门", "v": "热门" },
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
                { "n": "国产剧", "v": "国产剧" },
                { "n": "欧美剧", "v": "欧美剧" },
                { "n": "日剧", "v": "日剧" },
                { "n": "韩剧", "v": "韩剧" },
                { "n": "纪录片", "v": "纪录片" }
            ]
        }]
    },

    一级: `js:
        var type = MY_CATE || 'movie';
        var tag = MY_FL || '热门';   // 筛选标签，TVBox 通过 fyfilter 传进来
        var pg = parseInt(MY_PAGE || 1);
        var start = (pg - 1) * 20;
        var api = 'https://movie.douban.com/j/search_subjects?type=' + type
                + '&tag=' + encodeURIComponent(tag)
                + '&sort=recommend&page_limit=20&page_start=' + start;
        var d = [];
        try {
            var jo = JSON.parse(request(api, { timeout: 12000 }));
            var list = jo.subjects || [];
            for (var i = 0; i < list.length; i++) {
                var it = list[i];
                d.push({
                    title: it.title,
                    desc: '豆瓣 ' + it.rate + ' 分',
                    img: it.cover,
                    // 二级只带片名
                    url: it.title
                });
            }
        } catch (e) {
            log('[豆瓣] 榜单请求失败（可能被限流/需要代理）：' + e);
        }
        setResult(d);
    `,

    二级: `js:
        // 豆瓣只提供榜单，不提供正片；这里给出“去采集站搜”的入口
        var name = input;
        VOD = {
            vod_id: name,
            vod_name: name,
            vod_pic: '',
            vod_remarks: '豆瓣榜单条目',
            vod_content: '豆瓣只提供评分和榜单，不提供正片。点下面任意一行，会在采集站里用片名找片源。',
            vod_play_from: '去搜索',
            vod_play_url: '用片名搜索$' + name + ' 预告片$https://movie.douban.com'
        };
    `
};
