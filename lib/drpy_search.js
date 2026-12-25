/**
 * 全网搜片（drpy2）
 *
 * 作用：
 *   TVBox 的快速搜索受 quickSearch 数量限制，只会挑几个站搜。
 *   这个爬虫在搜索时把 18 个可用采集站全部搜一遍，结果按站标出来源，
 *   电影 / 剧集 / 动漫 / 综艺 / 短剧都能一屏看到，哪个站有高清就点哪个。
 *
 * 运行环境（对照 drpy2.min.js，写错就跑不起来）：
 *   - 搜索代码里可用变量：KEY(搜索词)、MY_PAGE(页码)、MY_URL
 *   - 列表页代码里可用变量：MY_CATE、MY_PAGE
 *   - setResult 只保留 url / title / desc / img(pic_url) 五个字段
 *   - 二级必须设置 VOD = {vod_name, vod_play_from, vod_play_url}
 *
 * config.json 的 sites 里加：
 *   {
 *     "key": "全网搜片",
 *     "name": "🔎全能｜全网搜片(爬虫)",
 *     "type": 3,
 *     "api": "https://gitee.com/chensongbai/bx/raw/master/lib/drpy2.min.js",
 *     "ext": "https://gitee.com/chensongbai/bx/raw/master/lib/drpy_search.js",
 *     "searchable": 1,
 *     "quickSearch": 0,
 *     "filterable": 0
 *   }
 */

var rule = {
    title: '全网搜片',
    host: 'https://api.niuniuzy.me',
    homeUrl: '/api.php/provide/vod/?ac=videolist&pg=1',
    url: '/api.php/provide/vod/?ac=videolist&pg=fypage',
    // ** 会被替换成搜索词；实际搜索在下面的「搜索」代码里覆盖
    searchUrl: 'https://api.niuniuzy.me/api.php/provide/vod/?ac=videolist&wd=**',
    headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36'
    },
    timeout: 20000,
    searchable: 1,
    filterable: 0,
    class_name: '电影&剧集&动漫&综艺',
    // 各站「电影/电视剧/动漫/综艺」的 type_id 基本一致（1/2/3/4）
    class_url: '1&2&3&4',

    // ===== 参与搜索的采集站（2026-12-22 实测；与 config.json 的 24 个点播站一致）=====
    // ★ 每个站都可能单独抽风，所以配合下面的「逐个请求 + 整体时间预算」策略：
    //   慢站超时不会拖垮整个搜索，只要能拿到部分结果就返回。
    // ★ 实测「暂不支持搜索」的站（API 的 wd= 参数无效，返回“暂不支持搜索”文本）：
    //   牛牛 / OK / WSY / 闪电 / 天涯 —— 在 TVBox 分类浏览/播放都能用，只是搜索接口没开，
    //   打 noSearch 标记后搜索时跳过（每个省 1~2 秒，不然会白白占掉整个搜索时间预算）。
    // ★ 星光4K：wd= 不报错但永远返回空列表（站点搜不了），同样 noSearch。
    // ★ 建安：API 的 wd= 参数完全无效（永远返回全量 66262 条），只能走站内网页搜索 → web 字段。
    // ★ 顺序按 2026-12-22 实测响应时间从快到慢排：预算用完会 break，快站排前面才不会漏。
    //   新增：光速（guangsu，API 约 2s）/ 金鹰（jinying，约 1.2s）—— 两站总库都 12 万+、搜索正常，
    //   但一级分类（t=1/2/3/4 等）多数为空、只有子分类有数据，所以 config 里 filterable:0。
    sources: [
        { name: '建安', api: 'http://154.219.117.232:9981/jacloudapi.php/provide/vod/', web: 'http://154.219.117.232:9981/index.php/vod/search.html?wd=' },
        { name: '非凡', api: 'http://ffzy.tv/api.php/provide/vod/' },
        { name: '金鹰', api: 'https://jinyingzy.com/api.php/provide/vod/' },
        { name: '巨量', api: 'https://api.juliang.live/api/provide/vod/' },
        { name: '360', api: 'https://360zy.com/api.php/provide/vod/' },
        { name: '淘片', api: 'https://taopianapi.com/cjapi/mc/vod/json.html' },
        { name: 'YY', api: 'https://api.yyzy-tv.vip/inc/apijson.php' },
        { name: '尤酷', api: 'https://api.ukuapi88.com/api.php/provide/vod/' },
        { name: '虎牙', api: 'https://www.huyaapi.com/api.php/provide/vod/from/hym3u8/' },
        { name: '天堂', api: 'https://api.dyttcj.com/api.php/provide/vod/' },
        { name: '光速', api: 'http://api.guangsuapi.com/api.php/provide/vod/' },
        { name: '无尽', api: 'https://api.wujinapi.com/api.php/provide/vod/' },
        { name: '量子', api: 'https://lzzyapi.com/api.php/provide/vod/' },
        { name: '百度', api: 'https://bdzy1.com/api.php/provide/vod/' },
        { name: '暴风', api: 'https://apibfzy.com/api.php/provide/vod/' },
        { name: '魔都', api: 'https://caiji.moduapi.cc/api.php/provide/vod/' },
        { name: '最大', api: 'https://api.zuidapi.com/api.php/provide/vod/' },
        { name: '吉吉', api: 'https://caiji.jjzyapi.com/api.php/provide/vod/' },
        { name: '牛牛', api: 'https://api.niuniuzy.me/api.php/provide/vod/from/nnm3u8', noSearch: true },
        { name: 'OK', api: 'https://api.okzyw.net/api.php/provide/vod/', noSearch: true },
        { name: 'WSY', api: 'https://api.wsyzy.net/api.php/provide/vod/', noSearch: true },
        { name: '闪电', api: 'https://sdzyapi.com/api.php/provide/vod/', noSearch: true },
        { name: '天涯', api: 'http://tyyszy.com/api.php/provide/vod/', noSearch: true },
        { name: '星光4K', api: 'https://xkykmovie.com/api/maccms', noSearch: true }
    ],

    // 搜索策略：drpy2 运行时没有「并发请求」的全局函数（只有一个同步的 request），
    // 所以这里是「逐个请求 + 总时间预算」：
    //   perSource = 每个站最多等多久；deadline = 整次搜索最多花多久。
    //   慢站被跳过也不会让 TVBox 卡死（否则时间一长 TVBox 会直接放弃、搜索框空白）。
    //   2026-12-22 实测：跳过 6 个 noSearch 站后，16 个站全部跑完约 36 秒；
    //   但 TVBox 搜索通常 20 秒就超时放弃，所以预算压到 25 秒，先跑快站。
    defaultPerSource: 5000,
    defaultDeadline: 25000,

    // ★ 首页推荐：drpy2 的 homeVod 取 rule.推荐，没有这个字段直接返回 "{}"（首页空白）。
    //   这里不写 '*'（* 会去跑 一级 的 24 个站，首页要几十秒，TVBox 早就放弃了），
    //   而是只挑 4 个最快的大站各取 8 条，1~3 秒内出首页。
    推荐: `js:
        var picks = [
            { name: '巨量', api: 'https://api.juliang.live/api/provide/vod/' },
            { name: '暴风', api: 'https://apibfzy.com/api.php/provide/vod/' },
            { name: '吉吉', api: 'https://caiji.jjzyapi.com/api.php/provide/vod/' },
            { name: '尤酷', api: 'https://api.ukuapi88.com/api.php/provide/vod/' }
        ];
        var d = [];
        for (var i = 0; i < picks.length; i++) {
            var src = picks[i];
            try {
                var sep = src.api.indexOf('?') > -1 ? '&' : '?';
                var jo = JSON.parse(request(src.api + sep + 'ac=videolist&pg=1', { timeout: 5000 }));
                var list = jo.list || [];
                for (var k = 0; k < list.length && k < 8; k++) {
                    var it = list[k];
                    var pic = it.vod_pic || '';
                    if (pic && pic.indexOf('http') !== 0) { pic = 'https:' + pic; }
                    d.push({
                        title: it.vod_name,
                        desc: '【' + src.name + '】' + (it.type_name || '') + ' ' + (it.vod_remarks || ''),
                        img: pic,
                        url: src.api + '|' + it.vod_id
                    });
                }
            } catch (e) {
                log('[首页] ' + src.name + ' 失败: ' + e);
            }
        }
        setResult(d);
    `,

    一级: `js:
        // ★ drpy2 的 home 分支不声明 MY_CATE / MY_PAGE，必须 typeof 判断后再取
        var pg = (typeof MY_PAGE !== 'undefined' && MY_PAGE) ? (parseInt(MY_PAGE, 10) || 1) : 1;
        var cate = (typeof MY_CATE !== 'undefined' && MY_CATE) ? String(MY_CATE) : '';
        var t0 = Date.now();
        var deadline = 15000;   // 分类页最多 15 秒（24 个站全跑要几十秒，TVBox 会超时）
        var d = [];
        var srcs = rule.sources || [];
        for (var i = 0; i < srcs.length; i++) {
            var src = srcs[i];
            // 时间预算用完就停：分类页宁可少几个站，也不能让 TVBox 等到超时白屏
            if (Date.now() - t0 > deadline) {
                log('[聚合] 已用 ' + (Date.now() - t0) + 'ms，跳过剩余 ' + (srcs.length - i) + ' 个站');
                break;
            }
            try {
                var sep = src.api.indexOf('?') > -1 ? '&' : '?';
                var url = src.api + sep + 'ac=videolist&pg=' + pg;
                // 分类过滤：只有分类 id 是数字时才加 t=，避免有的站报错
                if (cate && /^[0-9]+$/.test(cate)) {
                    url += '&t=' + cate;
                }
                var jo = JSON.parse(request(url, { timeout: 8000 }));
                var list = jo.list || [];
                for (var k = 0; k < list.length; k++) {
                    var it = list[k];
                    var pic = it.vod_pic || '';
                    if (pic && pic.indexOf('http') !== 0) { pic = 'https:' + pic; }
                    d.push({
                        title: it.vod_name,
                        desc: '【' + src.name + '】' + (it.type_name || '') + ' ' + (it.vod_remarks || ''),
                        img: pic,
                        url: src.api + '|' + it.vod_id
                    });
                    if (k >= 19) { break; } // 每个站最多 20 条，一页不至于太长
                }
            } catch (e) {
                log('[聚合] ' + src.name + ' 失败: ' + e);
            }
        }
        setResult(d);
    `,

    搜索: `js:
        var key = (typeof KEY === 'string' && KEY) ? KEY : '';
        var d = [];
        var srcs = rule.sources || [];
        var t0 = Date.now();
        var per = rule.defaultPerSource || 6000;      // 单个站最多等 6 秒
        var deadline = rule.defaultDeadline || 40000; // 整次搜索最多 40 秒

        for (var i = 0; i < srcs.length; i++) {
            var src = srcs[i];
            // 实测搜索接口不可用的站（API 返回“暂不支持搜索”或永远空结果）：搜索时直接跳过
            if (src.noSearch) { continue; }
            // 时间预算用完就别再等了：已拿到的结果直接返回，总比 TVBox 超时白屏好
            if (Date.now() - t0 > deadline) {
                log('[搜索] 已用 ' + (Date.now() - t0) + 'ms，剩余 ' + (srcs.length - i) + ' 个站跳过');
                break;
            }
            try {
                // 有 web 字段的站（建安）：其 API 的 wd= 参数无效（传什么都返回全量列表），
                // 只能走站内网页搜索，再用正则抠出 id / 标题 / 分类
                if (src.web) {
                    var html = request(src.web + encodeURIComponent(key), { timeout: per });
                    // 注意：这是模板字符串，正则的转义会被吃掉一层，所以这里全部改用不需要反斜杠的写法：
                    //   [0-9] 代替 \d 、[.] 代替 \. 、[^] 代替 [\s\S]（[^] 在 JS 里匹配任意字符含换行）
                    var re = new RegExp('<span class="xing_vb4"><a href="/index[.]php/vod/detail/id/([0-9]+)[.]html"[^>]*>([^<]*)</a></span>[^]*?<span class="xing_vb5">([^<]*)</span>', 'g');
                    var mm, cnt = 0;
                    while ((mm = re.exec(html || '')) && cnt < 20) {
                        cnt++;
                        d.push({
                            title: (mm[2] || '').trim(),
                            desc: '【' + src.name + '】' + (mm[3] || '').trim(),
                            img: '',
                            url: src.api + '|' + mm[1]
                        });
                    }
                    continue;
                }
                var sep = src.api.indexOf('?') > -1 ? '&' : '?';
                var url = src.api + sep + 'ac=videolist&wd=' + encodeURIComponent(key);
                var txt = request(url, { timeout: per });
                if (!txt) { continue; }
                var jo = JSON.parse(txt);
                var list = jo.list || [];
                for (var k = 0; k < list.length; k++) {
                    var it = list[k];
                    var pic = it.vod_pic || '';
                    if (pic && pic.indexOf('http') !== 0) { pic = 'https:' + pic; }
                    d.push({
                        title: it.vod_name,
                        desc: '【' + src.name + '】' + (it.type_name || '') + ' ' + (it.vod_remarks || ''),
                        img: pic,
                        url: src.api + '|' + it.vod_id
                    });
                }
            } catch (e) {
                log('[搜索] ' + src.name + ' 失败: ' + e);
            }
        }
        log('[搜索] 共 ' + d.length + ' 条，用时 ' + (Date.now() - t0) + 'ms');
        setResult(d);
    `,

    二级: `js:
        // input = "接口地址|vod_id"
        var idx = input.lastIndexOf('|');
        var api = input.substring(0, idx);
        var vid = input.substring(idx + 1);
        var sep = api.indexOf('?') > -1 ? '&' : '?';
        var jo = JSON.parse(request(api + sep + 'ac=detail&ids=' + vid, { timeout: 10000 }));
        var v = (jo.list || [])[0];
        if (!v) {
            VOD = { vod_id: vid, vod_name: '该源暂无数据', vod_remarks: '换一个源试试', vod_play_from: '空', vod_play_url: '无$' };
        } else {
            var pic = v.vod_pic || '';
            if (pic && pic.indexOf('http') !== 0) { pic = 'https:' + pic; }
            VOD = {
                vod_id: vid,
                vod_name: v.vod_name,
                vod_pic: pic,
                type_name: v.type_name || '',
                vod_year: v.vod_year || '',
                vod_area: v.vod_area || '',
                vod_remarks: v.vod_remarks || '',
                vod_actor: v.vod_actor || '',
                vod_director: v.vod_director || '',
                vod_content: (v.vod_content || '').replace(/<[^>]+>/g, ''),
                vod_play_from: v.vod_play_from || '',
                vod_play_url: v.vod_play_url || ''
            };
        }
    `
};
