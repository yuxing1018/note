/*
 * voca 2.0 — 语料库（三层语义树）
 * expr  上位层：固定表达 / 语义框架（能整句说出口的地道说法，说了就显得会聊）
 * nodes 中层：具体项（瑜伽、跑步、健身房…），每个都带自己的 keys
 * node.children 下层：这个具体项自己的下位词（提瑜伽才出差错、下犬式…）
 */
window.VOCA_LEXICON = (function () {
  var topics = [
    {
      id: 'exercise',
      en: 'Exercise & Health',
      zh: '运动与健康',
      keys: ['exercise', 'work out', 'workout', 'gym', 'fitness', 'yoga', 'running', 'run', 'swim', 'hiking', 'badminton', 'sport', 'fit', 'keep fit', '运动', '健身', '锻炼', '跑步', '瑜伽', '游泳', '打球'],
      expr: [
        ['exercise keeps me in shape', '运动让我保持身材和状态'],
        ['it clears my head', '运动让我脑子清空'],
        ['I try to keep active', '我尽量保持活动量'],
        ['I get my heart rate up', '把心率提上来'],
        ['it\'s a good way to blow off steam', '是释放压力的好办法'],
        ['I feel wrecked afterwards', '练完累瘫了'],
        ['I\'m not sporty at all', '我完全不擅长运动']
      ],
      nodes: [
        {
          en: 'yoga', zh: '瑜伽', keys: ['yoga', '瑜伽'],
          children: [['downward dog', '下犬式'], ['vinyasa flow', '流瑜伽'], ['hold a pose', '保持体式'], ['a beginner\'s class', '初级班'], ['flexibility', '柔韧度']]
        },
        {
          en: 'running', zh: '跑步', keys: ['running', 'run', 'jog', 'jogging', '跑步'],
          children: [['pace', '配速'], ['a 5k', '五公里'], ['shin splints', '小腿前侧疼'], ['hit the wall', '撞墙期'], ['trail run', '越野跑']]
        },
        {
          en: 'the gym', zh: '健身房', keys: ['gym', '健身房', '撸铁'],
          children: [['free weights', '自由重量'], ['treadmill', '跑步机'], ['personal trainer', '私教'], ['DOMS', '延迟性酸痛'], ['membership', '会员卡']]
        },
        {
          en: 'swimming', zh: '游泳', keys: ['swim', 'swimming', '游泳'],
          children: [['do laps', '来回游'], ['breaststroke', '蛙泳'], ['goggles', '泳镜'], ['lane', '泳道'], ['water confidence', '水性']]
        },
        {
          en: 'hiking', zh: '徒步', keys: ['hiking', 'hike', 'trail', '徒步', '爬山'],
          children: [['trail', '步道'], ['summit', '山顶'], ['blister', '水泡'], ['day pack', '小背包'], ['steep climb', '陡坡']]
        },
        {
          en: 'badminton', zh: '羽毛球', keys: ['badminton', '羽毛球'],
          children: [['rally', '多拍回合'], ['smash', '扣杀'], ['court', '场地'], ['racket', '球拍'], ['doubles', '双打']]
        }
      ]
    },
    {
      id: 'haircut',
      en: 'Hair & Appearance',
      zh: '发型与外表',
      keys: ['haircut', 'hair', 'barber', 'barbershop', 'hairdresser', 'salon', 'hairstyle', 'fringe', 'bangs', 'trim', '理发', '发型', '头发', '剪头发', '造型'],
      expr: [
        ['a fresh cut makes me feel like a new person', '剪完头发像换了个人'],
        ['it makes a difference to how I look', '对我形象影响挺大'],
        ['I\'m not fussy about it', '我对这个不挑剔'],
        ['it says a lot about how you present yourself', '这很能说明你有多在意自己的呈现'],
        ['I just want something low-maintenance', '我只想剪个好打理的']
      ],
      nodes: [
        {
          en: 'barbershop', zh: '理发店', keys: ['barbershop', 'barber', 'salon', '理发店'],
          children: [['a walk-in', '不用预约的散客'], ['queue on a Saturday', '周六排队'], ['the barber\'s chair', '理发椅'], ['a quick trim', '快速修剪'], ['book a slot', '约个号']]
        },
        {
          en: 'hairstyle', zh: '发型', keys: ['hairstyle', 'haircut', 'cut', '发型'],
          children: [['short back and sides', '两侧推短'], ['buzz cut', '寸头'], ['layered cut', '层次剪'], ['middle part', '中分'], ['fringe / bangs', '刘海']]
        },
        {
          en: 'hairdresser', zh: '理发师', keys: ['hairdresser', 'barber', '理发师'],
          children: [['knows what suits me', '懂什么适合我'], ['small talk', '闲聊'], ['blow-dry', '吹造型'], ['a good listener', '很会听需求'], ['pushy', '爱推销']]
        },
        {
          en: 'hair care', zh: '护发', keys: ['split ends', 'shampoo', 'conditioner', '护发', '分叉'],
          children: [['split ends', '分叉'], ['conditioner', '护发素'], ['hair mask', '发膜'], ['greasy', '出油'], ['dry and frizzy', '干枯毛躁']]
        },
        {
          en: 'the price', zh: '价格', keys: ['price', 'cheap', 'expensive', '价格', '贵'],
          children: [['dirt cheap', '便宜得离谱'], ['worth the money', '值这个钱'], ['a rip-off', '宰人的'], ['student discount', '学生折扣'], ['tips', '小费']]
        }
      ]
    },
    {
      id: 'weather',
      en: 'Weather & Season',
      zh: '天气与季节',
      keys: ['weather', 'rain', 'raining', 'sunny', 'hot', 'cold', 'humid', 'muggy', 'freezing', 'snow', 'wind', '天气', '下雨', '太热', '冷', '闷'],
      expr: [
        ['once it gets this muggy I just stay in', '一这么闷我就只想待在家'],
        ['it\'s been chucking it down all week', '这周一直在下大雨'],
        ['a bit of rain doesn\'t bother me', '下点雨我倒无所谓'],
        ['it\'s the humidity that drains me', '是湿气把我精力耗光了'],
        ['the weather\'s all over the place', '天气完全没谱'],
        ['I\'d rather be cooped up than soaked', '我宁可憋在家也不想淋雨']
      ],
      nodes: [
        {
          en: 'rainy season', zh: '雨季', keys: ['rain', 'rainy', 'drizzle', 'downpour', '下雨', '雨'],
          children: [['drizzle', '毛毛雨'], ['downpour', '暴雨'], ['a break in the rain', '雨停的一阵'], ['flooding', '积水'], ['carry an umbrella', '随身带伞']]
        },
        {
          en: 'heatwave', zh: '热浪', keys: ['hot', 'heat', 'heatwave', '热'],
          children: [['the sun\'s beating down', '太阳暴晒'], ['air-con', '空调'], ['heatstroke', '中暑'], ['stick to the shade', '待在阴凉处'], ['sweaty', '一身汗']]
        },
        {
          en: 'the cold', zh: '冷天', keys: ['cold', 'freezing', 'chilly', '冷'],
          children: [['freeze my socks off', '冻透了'], ['layer up', '多穿几层'], ['heating bill', '暖气费'], ['a nip in the air', '空气里有点凉意'], ['hot drinks', '热饮']]
        },
        {
          en: 'humidity', zh: '湿度', keys: ['humid', 'humidity', 'muggy', 'sticky', '闷', '潮'],
          children: [['muggy and sticky', '又闷又黏'], ['dehumidifier', '除湿机'], ['stuffy', '闷得慌'], ['sweat through my shirt', '汗湿衬衫'], ['frizzy hair', '头发炸毛']]
        },
        {
          en: 'season', zh: '季节', keys: ['season', 'autumn', 'spring', 'summer', 'winter', '季节'],
          children: [['shoulder season', '淡季/换季'], ['the best time of year', '一年里最好的时候'], ['daylight saving', '夏令时'], ['seasonal allergies', '换季过敏'], ['it cools down', '凉下来']]
        }
      ]
    },
    {
      id: 'travel',
      en: 'Travel & Holidays',
      zh: '旅行与假期',
      keys: ['travel', 'trip', 'holiday', 'vacation', 'flight', 'airport', 'hotel', 'beach', 'itinerary', 'tourist', '旅行', '旅游', '假期', '出差', '行程', '机场'],
      expr: [
        ['we went off-season and it was half the price', '我们淡季去的，价格一半'],
        ['the whole point was to switch off', '重点就是彻底放空'],
        ['it\'s worth every penny', '这钱花得值'],
        ['I\'d rather go off the beaten track', '我更想走小众路线'],
        ['I pack light and wing it', '我轻装上路、走到哪算哪'],
        ['I just needed a change of scenery', '我就是想换个环境']
      ],
      nodes: [
        {
          en: 'the flight', zh: '坐飞机', keys: ['flight', 'fly', 'plane', 'airport', '航班', '飞机', '机场'],
          children: [['layover', '中转'], ['carry-on', '随身行李'], ['check-in', '值机'], ['a red-eye', '红眼航班'], ['seat selection', '选座']]
        },
        {
          en: 'the seaside town', zh: '海边小镇', keys: ['beach', 'seaside', 'coast', '海', '海边'],
          children: [['seafront', '海滨道'], ['small harbour', '小港口'], ['souvenir shop', '纪念品店'], ['pebbly beach', '鹅卵石滩'], ['sunset', '日落']]
        },
        {
          en: 'sightseeing', zh: '逛景点', keys: ['sightseeing', 'tourist', 'tour', '景点', '打卡'],
          children: [['tick off a bucket list', '打卡心愿清单'], ['guided tour', '导览'], ['tourist trap', '游客坑'], ['landmark', '地标'], ['skip the queue', '免排队']]
        },
        {
          en: 'the hotel', zh: '住宿', keys: ['hotel', 'hostel', 'stay', '酒店', '住'],
          children: [['check out', '退房'], ['a room with a view', '有景的房间'], ['en-suite', '独卫'], ['no-frills', '没什么花哨配置'], ['a late checkout', '延迟退房']]
        },
        {
          en: 'the itinerary', zh: '行程', keys: ['itinerary', 'plan', 'schedule', '行程', '计划'],
          children: [['day trip', '一日游'], ['packed schedule', '行程排满'], ['free time', '自由时间'], ['book in advance', '提前预订'], ['leave room for spontaneity', '留点随机空间']]
        }
      ]
    },
    {
      id: 'study',
      en: 'Study & Exams',
      zh: '学习与考试',
      keys: ['study', 'studying', 'exam', 'revise', 'revision', 'ielts', 'school', 'university', 'course', 'homework', 'deadline', '学习', '考试', '复习', '备考', '雅思', '作业'],
      expr: [
        ['I break my revision into 25-minute chunks', '我把复习切成 25 分钟一段'],
        ['I keep putting it off', '我一直往后拖'],
        ['it\'s the only way to get used to the pressure', '这是唯一能适应压力的办法'],
        ['I\'m behind on everything', '我什么都落下了'],
        ['I cram the night before', '我考前一夜突击'],
        ['it\'s more about consistency than hours', '靠的是连续性不是时长']
      ],
      nodes: [
        {
          en: 'the exam', zh: '考试', keys: ['exam', 'test', 'mock', '考试', '模考'],
          children: [['mock test', '模拟考'], ['past paper', '真题'], ['band score', '分数段'], ['exam conditions', '考试环境'], ['resit', '重考']]
        },
        {
          en: 'revision', zh: '复习', keys: ['revise', 'revision', '复习'],
          children: [['revision plan', '复习计划'], ['flashcards', '记忆卡'], ['drift off', '走神'], ['study break', '学习间隙'], ['cram', '突击']]
        },
        {
          en: 'vocabulary', zh: '词汇', keys: ['vocabulary', 'word', 'words', '词汇', '单词'],
          children: [['word list', '词表'], ['collocation', '固定搭配'], ['paraphrase', '换说法'], ['use it in context', '放到语境里用'], ['slip my mind', '想不起来']]
        },
        {
          en: 'the class', zh: '上课', keys: ['class', 'lecture', 'course', '课', '上课'],
          children: [['lecture notes', '课堂笔记'], ['tutor', '家教'], ['study group', '学习小组'], ['hand in an assignment', '交作业'], ['seminar', '研讨课']]
        },
        {
          en: 'the deadline', zh: '截止日', keys: ['deadline', 'due', '截止'],
          children: [['tight turnaround', '时间很赶'], ['extension', '延期'], ['all-nighter', '通宵'], ['submit online', '线上提交'], ['last minute', '最后一刻']]
        }
      ]
    },
    {
      id: 'work',
      en: 'Work & Business',
      zh: '工作与项目',
      keys: ['work', 'job', 'proposal', 'project', 'meeting', 'client', 'deadline', 'boss', 'budget', 'company', 'team', '工作', '项目', '提案', '会议', '客户', '预算', '加班'],
      expr: [
        ['we need to weigh up the trade-offs', '我们得权衡取舍'],
        ['I\'ll flag it early rather than sit on it', '我会早点指出来而不是压着'],
        ['let\'s get the ball rolling', '我们先把事情启动起来'],
        ['keep the team in the loop', '同步给团队'],
        ['if we pull the deadline forward something has to give', '要提前截止日，就得有别的地方让步'],
        ['that\'s the bit that worries me', '我担心的就是这一点']
      ],
      nodes: [
        {
          en: 'the proposal', zh: '提案', keys: ['proposal', 'pitch', '提案', '方案'],
          children: [['draw up a proposal', '起草提案'], ['nail down the scope', '敲定范围'], ['milestones', '里程碑'], ['KPIs', '关键指标'], ['get sign-off', '拿到批准']]
        },
        {
          en: 'the meeting', zh: '会议', keys: ['meeting', 'call', '会议', '开会'],
          children: [['kick-off meeting', '启动会'], ['circle back on that', '这事之后再聊'], ['action items', '待办'], ['follow-up email', '跟进邮件'], ['dial in', '线上接入']]
        },
        {
          en: 'the budget', zh: '预算', keys: ['budget', 'cost', '预算', '成本'],
          children: [['budget allocation', '预算分配'], ['cut costs', '砍成本'], ['overrun', '超支'], ['headcount', '编制'], ['the numbers don\'t add up', '数字对不上']]
        },
        {
          en: 'the client', zh: '客户', keys: ['client', 'customer', '客户'],
          children: [['pain point', '痛点'], ['pushy', '催得紧'], ['a big ask', '要求很高'], ['keep them posted', '随时同步'], ['close the deal', '谈成']]
        },
        {
          en: 'the team', zh: '团队', keys: ['team', 'colleague', '团队', '同事'],
          children: [['bandwidth', '人手精力'], ['handover', '交接'], ['pull their weight', '各担一份'], ['one-to-one', '一对一'], ['workload', '工作量']]
        }
      ]
    },
    {
      id: 'food',
      en: 'Food & Eating',
      zh: '饮食与做饭',
      keys: ['food', 'cook', 'cooking', 'eat', 'eating', 'restaurant', 'meal', 'dinner', 'breakfast', 'coffee', 'takeaway', '吃', '做饭', '餐厅', '菜', '外卖', '咖啡'],
      expr: [
        ['I\'d rather throw something together at home', '我宁愿在家凑一顿'],
        ['it hits the spot after a long day', '忙完一天吃这个正合适'],
        ['I\'m not a fussy eater', '我不挑食'],
        ['eating out is a treat for me', '下馆子对我来说是种享受'],
        ['I cook to switch off', '我做饭是为了放松'],
        ['I\'ve got a bit of a sweet tooth', '我有点爱吃甜的']
      ],
      nodes: [
        {
          en: 'home cooking', zh: '家常菜', keys: ['cook', 'cooking', 'home-cooked', '做饭', '家常'],
          children: [['throw together a meal', '凑一顿饭'], ['a stir-fry', '快手炒菜'], ['leftovers', '剩菜'], ['meal prep', '备餐'], ['seasoning', '调味']]
        },
        {
          en: 'eating out', zh: '下馆子', keys: ['restaurant', 'eat out', 'dining', '餐厅', '下馆子'],
          children: [['book a table', '订位'], ['set menu', '套餐'], ['portion size', '分量'], ['service charge', '服务费'], ['split the bill', 'AA']]
        },
        {
          en: 'takeaway', zh: '外卖', keys: ['takeaway', 'delivery', 'order in', '外卖'],
          children: [['delivery fee', '配送费'], ['order in', '点外卖'], ['packaging', '包装'], ['go cold', '凉了'], ['late-night snack', '夜宵']]
        },
        {
          en: 'coffee', zh: '咖啡', keys: ['coffee', 'cafe', 'latte', '咖啡'],
          children: [['flat white', '澳白'], ['a caffeine hit', '咖啡因提神'], ['decaf', '低因'], ['coffee run', '出去买咖啡'], ['loyalty card', '集点卡']]
        },
        {
          en: 'food market', zh: '菜市场', keys: ['market', 'stall', 'grocery', '市场', '菜市场'],
          children: [['food stall', '小吃摊'], ['fresh produce', '新鲜食材'], ['bargain', '砍价'], ['local speciality', '本地特色'], ['in season', '当季']]
        }
      ]
    },
    {
      id: 'tech',
      en: 'Tech & Screen Time',
      zh: '科技与手机',
      keys: ['phone', 'app', 'social media', 'internet', 'online', 'computer', 'technology', 'laptop', 'scroll', '手机', '网络', '科技', '社交', '软件', '刷手机'],
      expr: [
        ['I set a screen-time limit and then just tap ignore', '我设了屏幕限制，然后直接点忽略'],
        ['one clip turns into an hour', '一个短片能刷成一小时'],
        ['it eats up my evening', '它把我一晚上吃掉了'],
        ['I\'m trying to unplug a bit more', '我在试着少上点网'],
        ['it\'s a bit of a time sink', '挺费时间的'],
        ['the algorithm knows exactly what to feed me', '算法太懂该推什么给我了']
      ],
      nodes: [
        {
          en: 'social media', zh: '社交媒体', keys: ['social media', 'instagram', 'tiktok', 'feed', '社交', '刷'],
          children: [['doom-scroll', '无脑刷屏'], ['group chat', '群聊'], ['go viral', '爆火'], ['follower count', '粉丝数'], ['unfollow', '取关']]
        },
        {
          en: 'the phone', zh: '手机', keys: ['phone', 'mobile', '手机'],
          children: [['low battery', '电量不足'], ['notification', '通知'], ['screen time', '屏幕时长'], ['swipe', '划屏'], ['cracked screen', '碎屏']]
        },
        {
          en: 'apps', zh: 'App', keys: ['app', 'apps', 'software', 'app'],
          children: [['subscription', '订阅'], ['pop-up ad', '弹窗广告'], ['update', '更新'], ['free trial', '免费试用'], ['log in', '登录']]
        },
        {
          en: 'video calls', zh: '视频通话', keys: ['video call', 'zoom', 'meeting online', '视频', '通话'],
          children: [['mute yourself', '静音'], ['bad connection', '网络差'], ['freeze', '卡住'], ['screen share', '共享屏幕'], ['dial in', '接入']]
        },
        {
          en: 'AI tools', zh: 'AI 工具', keys: ['ai', 'chatgpt', 'model', 'ai'],
          children: [['prompt', '提示词'], ['hallucinate', '胡编'], ['double-check', '再核对一遍'], ['automate', '自动化'], ['cut out the busywork', '省掉琐事']]
        }
      ]
    },
    {
      id: 'hometown',
      en: 'Hometown & City',
      zh: '家乡与城市',
      keys: ['hometown', 'city', 'town', 'neighbourhood', 'neighborhood', 'live', 'living', 'district', '家乡', '城市', '小区', '老家', '住'],
      expr: [
        ['it\'s nothing fancy but everything\'s close', '不豪华，但什么都近'],
        ['it still feels like a proper neighbourhood', '还有真正的邻里感'],
        ['it\'s changed a lot in the last few years', '这几年变化挺大'],
        ['rent has gone through the roof', '房租涨上天了'],
        ['I\'d rather live somewhere quieter', '我更愿意住安静点的地方'],
        ['you get a bit of everything here', '这里什么都有点']
      ],
      nodes: [
        {
          en: 'the neighbourhood', zh: '街区', keys: ['neighbourhood', 'neighborhood', 'district', '小区', '街区'],
          children: [['tight-knit community', '关系紧密的社区'], ['corner shop', '街角小店'], ['a bit run-down', '有点破旧'], ['up-and-coming', '正在发展'], ['noisy neighbours', '吵闹的邻居']]
        },
        {
          en: 'public transport', zh: '公共交通', keys: ['metro', 'bus', 'transport', 'subway', '地铁', '公交', '交通'],
          children: [['rush hour', '高峰'], ['fare', '车费'], ['transfer', '换乘'], ['last train', '末班车'], ['packed carriage', '挤满人的车厢']]
        },
        {
          en: 'the high street', zh: '主街', keys: ['high street', 'shops', 'downtown', '主街', '商业街'],
          children: [['chain stores', '连锁店'], ['night market', '夜市'], ['sidewalk', '人行道'], ['street food', '街头小吃'], ['busker', '街头艺人']]
        },
        {
          en: 'green space', zh: '绿地', keys: ['park', 'green', 'garden', '公园', '绿地'],
          children: [['a run round the park', '绕公园跑一圈'], ['bench', '长椅'], ['dog walkers', '遛狗的人'], ['picnic', '野餐'], ['well-kept', '打理得好']]
        },
        {
          en: 'housing', zh: '住房', keys: ['flat', 'apartment', 'rent', 'house', '房', '房租'],
          children: [['block of flats', '公寓楼'], ['deposit', '押金'], ['flatmate', '室友'], ['lease', '租约'], ['a shoebox', '小得可怜的房子']]
        }
      ]
    },
    {
      id: 'hobby',
      en: 'Hobbies & Free Time',
      zh: '爱好与闲暇',
      keys: ['hobby', 'hobbies', 'music', 'book', 'reading', 'film', 'movie', 'guitar', 'game', 'gaming', '爱好', '音乐', '看书', '电影', '游戏', '周末'],
      expr: [
        ['it does the trick after a long day', '忙完一天它真挺管用'],
        ['I picked it up during lockdown', '我是封控期间开始玩的'],
        ['I\'m not great at it but I enjoy it', '我水平一般但挺享受'],
        ['it keeps me sane', '它让我保持清醒'],
        ['I\'d rather do that than scroll on my phone', '我宁愿干这个也不想刷手机'],
        ['I\'ve been meaning to get back into it', '我一直想重新捡起来']
      ],
      nodes: [
        {
          en: 'music', zh: '音乐', keys: ['music', 'guitar', 'band', 'playlist', '音乐', '吉他'],
          children: [['playlist', '歌单'], ['gig', '现场演出'], ['open mic', '开放麦'], ['indie band', '独立乐队'], ['learn by ear', '靠耳朵学']]
        },
        {
          en: 'reading', zh: '看书', keys: ['read', 'reading', 'book', 'novel', '看书', '书'],
          children: [['page-turner', '好看得停不下来'], ['plot twist', '剧情反转'], ['skim through', '草草翻过'], ['book club', '读书会'], ['I can\'t put it down', '放不下']]
        },
        {
          en: 'films & series', zh: '影视', keys: ['film', 'movie', 'series', 'show', 'netflix', '电影', '剧'],
          children: [['binge a series', '刷剧'], ['subtitles', '字幕'], ['spoiler', '剧透'], ['plot', '剧情'], ['rewatch', '二刷']]
        },
        {
          en: 'gaming', zh: '打游戏', keys: ['game', 'gaming', 'console', '游戏'],
          children: [['co-op', '合作模式'], ['level up', '升级'], ['lag', '卡顿'], ['squad up', '开黑'], ['rage quit', '气到退游']]
        },
        {
          en: 'photography', zh: '摄影', keys: ['photo', 'photography', 'camera', '摄影', '拍照'],
          children: [['golden hour', '黄金时刻'], ['shutter speed', '快门'], ['composition', '构图'], ['film camera', '胶片机'], ['editing', '修图']]
        }
      ]
    },
    {
      id: 'shopping',
      en: 'Shopping & Clothes',
      zh: '购物与穿搭',
      keys: ['shop', 'shopping', 'buy', 'clothes', 'price', 'cheap', 'expensive', 'online shopping', 'jacket', 'shoes', '购物', '买', '衣服', '价格', '打折'],
      expr: [
        ['I\'ll shop around first', '我先比比价'],
        ['I only buy stuff I\'ll actually wear', '我只买真会穿的'],
        ['it\'s a bit out of my budget', '有点超预算'],
        ['I\'ll sleep on it', '我再想想'],
        ['it was worth every penny', '这钱花得值'],
        ['I\'m trying not to impulse buy', '我在克制冲动消费']
      ],
      nodes: [
        {
          en: 'clothes', zh: '衣服', keys: ['clothes', 'jacket', 'shirt', 'shoes', 'outfit', '衣服', '鞋'],
          children: [['try it on', '试穿'], ['size up', '买大一号'], ['the fit', '版型'], ['basic wardrobe', '基础款'], ['sits in my wardrobe', '挂在衣柜里没穿']]
        },
        {
          en: 'online shopping', zh: '网购', keys: ['online shopping', 'taobao', 'amazon', 'order', '网购', '网上买'],
          children: [['delivery fee', '运费'], ['same-day delivery', '当日达'], ['return policy', '退货政策'], ['reviews', '评价'], ['click and collect', '线上下单门店取']]
        },
        {
          en: 'the sales', zh: '打折季', keys: ['sale', 'sales', 'discount', '打折', '促销'],
          children: [['half price', '半价'], ['bargain', '捡漏'], ['dirt cheap', '便宜得离谱'], ['sold out', '卖光'], ['last season', '上一季']]
        },
        {
          en: 'the price', zh: '价格', keys: ['price', 'expensive', 'cheap', '价格', '贵'],
          children: [['price tag', '价签'], ['a rip-off', '宰人'], ['worth the money', '值这个钱'], ['budget-friendly', '不贵'], ['splurge', '狠心买']]
        },
        {
          en: 'the shop', zh: '店铺', keys: ['shop', 'store', 'mall', '店铺', '商场'],
          children: [['fitting room', '试衣间'], ['receipt', '小票'], ['queue at the till', '收银排队'], ['shop assistant', '店员'], ['vintage store', '古着店']]
        }
      ]
    },
    {
      id: 'transport',
      en: 'Commute & Transport',
      zh: '通勤与交通',
      keys: ['bus', 'train', 'subway', 'metro', 'commute', 'drive', 'traffic', 'bike', 'taxi', 'transport', '交通', '地铁', '公交', '通勤', '堵车'],
      expr: [
        ['door to door it\'s about 40 minutes', '门到门大概 40 分钟'],
        ['I\'d rather leave early than fight the rush', '我宁愿早走也不想挤高峰'],
        ['it\'s a nightmare to park around here', '这附近停车是噩梦'],
        ['I can\'t be bothered to drive', '我懒得开车'],
        ['I usually just hop on the metro', '我一般直接坐地铁'],
        ['it eats an hour each way', '单程就要一小时']
      ],
      nodes: [
        {
          en: 'the metro', zh: '地铁', keys: ['metro', 'subway', 'underground', '地铁'],
          children: [['platform', '站台'], ['transfer', '换乘'], ['packed carriage', '挤满人的车厢'], ['announcement', '报站'], ['last train', '末班车']]
        },
        {
          en: 'the bus', zh: '公交', keys: ['bus', '公交'],
          children: [['run for the bus', '追公交'], ['timetable', '时刻表'], ['stop', '站点'], ['fare', '车费'], ['miss it by a minute', '就差一分钟没赶上']]
        },
        {
          en: 'driving', zh: '开车', keys: ['drive', 'car', 'traffic', 'parking', '开车', '堵车'],
          children: [['get stuck in traffic', '堵在路上'], ['parking space', '车位'], ['tailgating', '跟车太近'], ['roadworks', '道路施工'], ['rush hour', '高峰']]
        },
        {
          en: 'cycling', zh: '骑车', keys: ['bike', 'cycling', 'cycle', '骑车', '自行车'],
          children: [['cycling lane', '自行车道'], ['helmet', '头盔'], ['bike share', '共享单车'], ['puncture', '爆胎'], ['uphill', '上坡']]
        },
        {
          en: 'taxis', zh: '打车', keys: ['taxi', 'uber', 'cab', '打车'],
          children: [['surge pricing', '动态加价'], ['meter', '计价器'], ['hail a cab', '拦车'], ['detour', '绕路'], ['drop-off point', '下车点']]
        }
      ]
    },
    {
      id: 'feelings',
      en: 'Feelings & Stress',
      zh: '情绪与压力',
      keys: ['stress', 'stressed', 'tired', 'anxious', 'worried', 'happy', 'excited', 'nervous', 'pressure', '压力', '累', '焦虑', '开心', '紧张', '烦'],
      expr: [
        ['I was bricking it beforehand', '我事先紧张得不行'],
        ['it was a weight off my shoulders', '真是如释重负'],
        ['I was over the moon', '我乐疯了'],
        ['it got a bit much', '有点顶不住了'],
        ['I just needed to let off steam', '我就是需要发泄一下'],
        ['I try not to bottle it up', '我尽量不憋着']
      ],
      nodes: [
        {
          en: 'stress', zh: '压力', keys: ['stress', 'stressed', 'pressure', '压力'],
          children: [['stressed out', '压力山大'], ['burn-out', '倦怠'], ['keep it together', '稳住别崩'], ['a pep talk', '打气'], ['deadline pressure', '截止日压力']]
        },
        {
          en: 'tiredness', zh: '疲惫', keys: ['tired', 'exhausted', 'worn out', '累'],
          children: [['worn out', '累坏了'], ['catch up on sleep', '补觉'], ['run down', '状态差'], ['a power nap', '小睡'], ['drained', '被掏空']]
        },
        {
          en: 'nervousness', zh: '紧张', keys: ['nervous', 'anxious', '紧张', '焦虑'],
          children: [['butterflies in my stomach', '心里打鼓'], ['dry mouth', '口干'], ['shaky hands', '手抖'], ['take a deep breath', '深呼吸'], ['self-doubt', '自我怀疑']]
        },
        {
          en: 'relief', zh: '放松', keys: ['relief', 'relieved', 'relax', '轻松'],
          children: [['a weight off my shoulders', '如释重负'], ['breathe again', '松口气'], ['me time', '独处时间'], ['unwind', '放松下来'], ['slow down', '慢下来']]
        },
        {
          en: 'happiness', zh: '开心', keys: ['happy', 'excited', 'glad', '开心', '兴奋'],
          children: [['over the moon', '乐疯了'], ['chuffed', '挺得意'], ['buzzing', '兴奋得上头'], ['a proper treat', '一次享受'], ['in a good mood', '心情好']]
        }
      ]
    },
    {
      id: 'family',
      en: 'Family & Friends',
      zh: '家人与朋友',
      keys: ['family', 'friend', 'friends', 'parents', 'mum', 'mom', 'dad', 'kids', 'sibling', '家人', '朋友', '父母', '亲戚', '聚会'],
      expr: [
        ['we go way back', '我们认识很多年了'],
        ['they always have my back', '他们总站在我这边'],
        ['we\'ve drifted apart a bit since uni', '毕业后我们有点疏远了'],
        ['we still call every month', '我们每月还是会通电话'],
        ['it\'s the little things that matter', '重要的是那些小事'],
        ['we pick up where we left off', '我们总能接着上次聊']
      ],
      nodes: [
        {
          en: 'close friends', zh: '好朋友', keys: ['friend', 'friends', 'mate', '朋友'],
          children: [['a shoulder to cry on', '倾诉对象'], ['hit it off', '一见如故'], ['childhood friend', '发小'], ['catch up', '叙旧'], ['drift apart', '疏远']]
        },
        {
          en: 'family', zh: '家人', keys: ['family', 'parents', 'mum', 'dad', '家人', '父母'],
          children: [['extended family', '大家庭'], ['in-laws', '公婆/岳父母'], ['sibling', '兄弟姐妹'], ['family dinner', '家庭聚餐'], ['strict upbringing', '严格的教养']]
        },
        {
          en: 'get-togethers', zh: '聚会', keys: ['party', 'gathering', 'get-together', '聚会', '聚餐'],
          children: [['a big do', '一场大聚会'], ['potluck', '各自带菜'], ['housewarming', '乔迁'], ['RSVP', '回复是否参加'], ['call it a night', '散了']]
        },
        {
          en: 'flatmates', zh: '室友', keys: ['flatmate', 'roommate', '室友'],
          children: [['split the bills', '分摊账单'], ['chores rota', '值日表'], ['house rules', '合住规矩'], ['click with someone', '合得来'], ['personal space', '私人空间']]
        }
      ]
    },
    {
      id: 'environment',
      en: 'Environment',
      zh: '环境与环保',
      keys: ['environment', 'climate', 'pollution', 'recycle', 'recycling', 'plastic', 'energy', 'green', 'waste', '环境', '环保', '污染', '气候', '垃圾'],
      expr: [
        ['small stuff does add up over a year', '小事一年下来积少成多'],
        ['I try to do my bit', '我尽量尽一份力'],
        ['it\'s easier said than done', '说起来容易做起来难'],
        ['convenience always wins unless it\'s made easy', '只要不方便，人还是会选省事的'],
        ['it was a bit of a wake-up call', '这算是一记警钟']
      ],
      nodes: [
        {
          en: 'plastic', zh: '塑料', keys: ['plastic', 'packaging', '塑料', '包装'],
          children: [['single-use', '一次性的'], ['carry a bottle', '自带水杯'], ['microplastics', '微塑料'], ['plastic bag charge', '塑料袋收费'], ['refill station', '续装点']]
        },
        {
          en: 'recycling', zh: '回收', keys: ['recycle', 'recycling', '回收'],
          children: [['recycling bin', '回收桶'], ['sort it out', '分类'], ['landfill', '垃圾填埋'], ['second-hand', '二手'], ['repair instead of replace', '修而不是换']]
        },
        {
          en: 'climate', zh: '气候', keys: ['climate', 'global warming', '气候'],
          children: [['carbon footprint', '碳足迹'], ['emissions', '排放'], ['extreme weather', '极端天气'], ['offset', '抵消'], ['net zero', '净零']]
        },
        {
          en: 'energy', zh: '能源', keys: ['energy', 'electricity', 'solar', '能源', '电'],
          children: [['renewable', '可再生的'], ['solar panel', '太阳能板'], ['energy bill', '电费'], ['switch off', '关掉'], ['standby', '待机耗电']]
        },
        {
          en: 'food waste', zh: '食物浪费', keys: ['waste', 'leftovers', '食物', '浪费'],
          children: [['leftovers', '剩菜'], ['meal plan', '买菜计划'], ['use-by date', '保质期'], ['compost', '堆肥'], ['portion control', '控制分量']]
        }
      ]
    }
  ];

  /* 通用层：任何一段话都能挂上去的口语桥梁 */
  var general = {
    en: 'Everyday talk',
    zh: '通用口语',
    expr: [
      ['to be honest', '老实说'],
      ['off the top of my head', '一时想起来的'],
      ['more often than not', '十有八九'],
      ['it depends', '看情况'],
      ['I\'d say', '我会说'],
      ['as it happens', '正好、巧了']
    ],
    nodes: [
      {
        en: 'a bit of a chore', zh: '有点麻烦事', keys: ['chore', 'bother', '麻烦'],
        children: [['a faff', '折腾'], ['put it off', '往后拖'], ['get it out of the way', '赶紧弄完'], ['worth the effort', '值得费劲']]
      },
      {
        en: 'my go-to', zh: '我的首选', keys: ['favourite', 'favorite', 'usually', '首选'],
        children: [['default choice', '默认选择'], ['never lets me down', '从没让我失望'], ['a safe bet', '稳妥选择'], ['stick with it', '就一直用这个']]
      }
    ]
  };

  /* 弱表达 → 更地道（对应负面清单：把作文腔换成口语） */
  var upgrades = [
    ['very good', 'spot on', '非常好'],
    ['really good', 'brilliant', '很棒'],
    ['very bad', 'rubbish', '挺糟的'],
    ['very tired', 'worn out', '累坏了'],
    ['very happy', 'over the moon', '乐疯了'],
    ['very big', 'massive', '特别大'],
    ['very small', 'tiny', '特别小'],
    ['very important', 'a big deal', '很重要'],
    ['a lot of', 'loads of', '很多'],
    ['I think', 'I\'d say', '我会说'],
    ['in my opinion', 'for me, personally', '就我而言'],
    ['because of this', 'so that\'s why', '所以这就是为什么'],
    ['I like it', 'I\'m into it', '我挺喜欢'],
    ['I don\'t like it', 'it\'s not my cup of tea', '不是我的菜'],
    ['fix the problem', 'sort it out', '把问题解决'],
    ['nowadays', 'these days', '现在'],
    ['furthermore', 'plus', '而且'],
    ['moreover', 'and on top of that', '再加上'],
    ['consequently', 'so', '所以'],
    ['in addition', 'also', '另外'],
    ['therefore', 'that\'s why', '因此'],
    ['utilize', 'use', '使用'],
    ['purchase', 'buy', '买'],
    ['commence', 'start', '开始'],
    ['significant', 'a big', '重要的'],
    ['crucial', 'key', '关键的'],
    ['delicious', 'proper nice', '很好吃'],
    ['beautiful', 'gorgeous', '漂亮'],
    ['interesting', 'intriguing', '有意思']
  ];

  /* 示例对话：没有麦克风/没接模型时也能看到完整效果 */
  var samples = [
    { en: 'I try to keep active, mostly yoga and a bit of running.', zh: '我尽量保持活动，主要是瑜伽和一点跑步。' },
    { en: 'Yoga really clears my head after work. I do a beginner\'s class on Tuesdays.', zh: '瑜伽真的能让我下班后脑子清空，我周二上初级班。' },
    { en: 'My running pace is nothing special, but I get my heart rate up and feel wrecked afterwards.', zh: '我配速一般，但心率能上去，练完累瘫。' },
    { en: 'Honestly, I\'m due for a haircut — my hair\'s getting out of hand.', zh: '说实话，我该剪头发了，头发越来越难打理。' },
    { en: 'I go to a small barbershop round the corner. It\'s dirt cheap and the barber knows what suits me.', zh: '我去街角一家小理发店，特别便宜，理发师也懂什么适合我。' },
    { en: 'I\'m thinking of going for a short back and sides this time, something low-maintenance.', zh: '这次我想剪两侧推短，好打理的那种。' },
    { en: 'Plus the weather\'s been so muggy that I can\'t stand having long hair.', zh: '而且最近天气这么闷，长发我实在受不了。' },
    { en: 'I\'d love to get away for a few days once it cools down — maybe a seaside town.', zh: '等天气凉下来我想出去玩几天，也许找个海边小镇。' },
    { en: 'I\'d rather go off-season, to be honest. Half the price, half the crowds.', zh: '说实话我更想淡季去，价格一半，人也一半。' }
  ];

  /* 每个话题通用的“可以接着说”的完整句 */
  var says = {
    exercise: [
      ['I\'m really into yoga at the moment — it clears my head better than anything else.', '我最近很迷瑜伽，它比其他任何方式都更能让我放空。'],
      ['I wouldn\'t call myself sporty, but I do try to keep active a few times a week.', '我不会说自己擅长运动，但确实尽量每周活动几次。']
    ],
    haircut: [
      ['I go for a short back and sides — it\'s low-maintenance and I don\'t have to touch it for weeks.', '我剪两侧推短，好打理，好几周都不用管。'],
      ['The last hairdresser gave me layers that didn\'t sit right, so I\'m a bit wary now.', '上次理发师给我打的层次不服帖，所以我现在有点犹豫。']
    ],
    weather: [
      ['Once it gets this muggy, I just want to stay in with the air-con on.', '一旦这么闷，我就只想待在空调房里。'],
      ['A bit of rain doesn\'t bother me — it\'s the humidity that drains my energy.', '下点雨我倒无所谓，是湿气把精力都耗光了。']
    ],
    travel: [
      ['We went off-season, so it was half the price and half the crowds.', '我们淡季去的，价格和人都少一半。'],
      ['The whole point was to switch off, not to tick off sights one by one.', '重点就是彻底放空，而不是一个个打卡景点。']
    ],
    study: [
      ['I break my revision into 25-minute chunks, otherwise I just drift off.', '我把复习切成 25 分钟一段，不然就走神。'],
      ['I do past papers under timed conditions — it\'s the only way to get used to the pressure.', '我掐时间做真题，这是唯一能适应压力的办法。']
    ],
    work: [
      ['If we pull the deadline forward, something else has to give — it\'s a straight trade-off.', '要把截止日提前，就得有别的地方让步，这就是纯权衡。'],
      ['I\'d rather test it on a small pilot than roll it out everywhere at once.', '我更想先小范围试点，而不是一次性全面铺开。']
    ],
    food: [
      ['I\'d rather throw something together at home than order in again.', '我宁愿在家凑一顿，也不想再点外卖了。'],
      ['Weeknights I keep it simple — a stir-fry and some rice hits the spot.', '工作日晚上我搞得很简单，一个炒菜加米饭就很满足。']
    ],
    tech: [
      ['I set a screen-time limit, but honestly I just tap ignore.', '我设了屏幕使用限制，但说实话我直接点忽略。'],
      ['One clip turns into an hour — the algorithm knows exactly what to feed me.', '一个短片能刷成一小时，算法太懂该推什么给我了。']
    ],
    hometown: [
      ['It\'s nothing fancy, but everything I need is a stone\'s throw from my flat.', '这地方不豪华，但我要的一切都在公寓附近。'],
      ['What I like most is that it still feels like a proper neighbourhood.', '我最喜欢的是它还有真正的邻里感。']
    ],
    hobby: [
      ['I\'m not great at it, but it does the trick after a long day.', '我水平一般，但忙完一天它真挺管用。'],
      ['I picked it up during lockdown and somehow stuck with it.', '我是封控期间开始的，不知怎么就坚持下来了。']
    ],
    shopping: [
      ['I\'ll shop around first — the same jacket was half price online.', '我先比比价，同一件外套网上只要一半。'],
      ['I only buy stuff I\'ll actually wear, otherwise it just sits in my wardrobe.', '我只买真会穿的，不然就挂在衣柜里。']
    ],
    transport: [
      ['Door to door it\'s about 40 minutes, which isn\'t awful.', '门到门大概 40 分钟，还不算太糟。'],
      ['I\'d rather leave ten minutes early than fight the rush hour.', '我宁愿早走十分钟，也不想跟高峰挤。']
    ],
    feelings: [
      ['I was bricking it before the presentation, but it went fine.', '演讲前我紧张得不行，结果还挺顺。'],
      ['Once I get it down on paper, it stops spinning round my head.', '一旦写下来，它就不在脑子里打转了。']
    ],
    family: [
      ['We\'ve drifted apart a bit since uni, but we still call every month.', '毕业后我们有点疏远了，但每月还是会通电话。'],
      ['What I value most is that they always have my back.', '我最看重的是他们总站在我这边。']
    ],
    environment: [
      ['Small stuff like carrying a bottle does add up over a year.', '像自带水杯这种小事，一年下来真的积少成多。'],
      ['The tricky bit is that convenience always wins unless it\'s made easy.', '麻烦的是，只要不方便，人总会选省事的那条路。']
    ]
  };

  return { topics: topics, general: general, upgrades: upgrades, samples: samples, says: says };
})();
