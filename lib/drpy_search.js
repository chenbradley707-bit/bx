/**
 * 全网搜片（drpy2）
 *
 * 作用：
 *   TVBox 的快速搜索受 quickSearch 数量限制，只会挑几个站搜。
 *   这个爬虫在搜索时把 13 个苹果CMS 采集站全部搜一遍，结果按站标出来源，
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

    // ===== 参与搜索的采集站（2026-12-21 实测可用）=====
    sources: [
        { name: '牛牛', api: 'https://api.niuniuzy.me/api.php/provide/vod/' },
        { name: 'OK', api: 'https://api.okzyw.net/api.php/provide/vod/' },
        { name: 'YY', api: 'https://api.yyzy-tv.vip/inc/apijson.php' },
        { name: '吉吉', api: 'https://caiji.jjzyapi.com/api.php/provide/vod/' },
        { name: 'WSY', api: 'https://api.wsyzy.net/api.php/provide/vod/' },
        { name: '巨量', api: 'https://api.juliang.live/api/provide/vod/' },
        { name: 'CK', api: 'https://ckzy.me/api.php/provide/vod/' },
        { name: '闪电', api: 'https://shandianzy.cc/api.php/provide/vod/' },
        { name: '天堂', api: 'https://api.dyttcj.com/api.php/provide/vod/' },
        { name: '虎牙', api: 'https://www.huyaapi.com/api.php/provide/vod/from/hym3u8/' },
        { name: '百度', api: 'https://api.apibdzy.com/api.php/provide/vod/' },
        { name: '无尽', api: 'https://api.wujinapi.com/api.php/provide/vod/' },
        { name: '量子', api: 'https://lzzyapi.com/api.php/provide/vod/' },
        { name: '非凡', api: 'http://ffzy.tv/api.php/provide/vod/' },
        { name: '暴风', api: 'https://apibfzy.com/api.php/provide/vod/' },
        { name: '尤酷', api: 'https://api.ukuapi88.com/api.php/provide/vod/' },
        { name: '天涯', api: 'http://tyyszy.com/api.php/provide/vod/' },
        { name: '最大', api: 'https://api.zuidapi.com/api.php/provide/vod/' },
        { name: '魔都', api: 'https://caiji.moduapi.cc/api.php/provide/vod/' },
        { name: '建安', api: 'http://154.219.117.232:9981/jacloudapi.php/provide/vod' },
        { name: '360', api: 'https://360zy.com/api.php/provide/vod/' },
        { name: '星光4K', api: 'https://xkykmovie.com/api/maccms' }
    ],

    一级: `js:
        var pg = parseInt(MY_PAGE || 1);
        var d = [];
        var srcs = rule.sources || [];
        for (var i = 0; i < srcs.length; i++) {
            var src = srcs[i];
            try {
                var sep = src.api.indexOf('?') > -1 ? '&' : '?';
                var url = src.api + sep + 'ac=videolist&pg=' + pg;
                // 分类过滤：只有分类 id 是数字时才加 t=，避免有的站报错
                if (MY_CATE && /^[0-9]+$/.test(String(MY_CATE))) {
                    url += '&t=' + MY_CATE;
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
        for (var i = 0; i < srcs.length; i++) {
            var src = srcs[i];
            try {
                var sep = src.api.indexOf('?') > -1 ? '&' : '?';
                var url = src.api + sep + 'ac=videolist&wd=' + encodeURIComponent(key);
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
                }
            } catch (e) {
                log('[搜索] ' + src.name + ' 失败: ' + e);
            }
        }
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
