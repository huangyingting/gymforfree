import content from '@/data/zh-CN.json';

const translations: Record<string, string> = {
  ...content,
  All: '全部', Chest: '胸部', Back: '背部', Shoulders: '肩部', Arms: '手臂',
  Core: '核心', Legs: '腿部', Glutes: '臀部', Quads: '股四头肌', Adductors: '内收肌群',
  Hamstrings: '腘绳肌', 'Lower Back': '下背部', 'Upper Back': '上背部',
  Forearms: '前臂', Traps: '斜方肌', 'Front Delts': '三角肌前束', Triceps: '肱三头肌',
  'Side Delts': '三角肌中束', 'Hip Flexors': '髋屈肌群', Biceps: '肱二头肌', Calves: '小腿',
  Abductors: '外展肌群', Obliques: '腹斜肌', 'Rear Delts': '三角肌后束', Tibialis: '胫骨前肌',
  Lats: '背阔肌', Neck: '颈部', Abs: '腹肌', 'Lower back': '下背部', 'Upper back': '上背部',
  'Inner thighs': '大腿内侧', 'Hip flexors': '髋屈肌群', Shins: '小腿前侧',
  'Any Gear': '全部器械', Bodyweight: '徒手', Dumbbell: '哑铃', Barbell: '杠铃',
  Cable: '绳索', Machine: '固定器械', Kettlebell: '壶铃', 'Band / TRX': '弹力带 / 悬吊',
  Equipment: '器械', Muscle: '肌群', 'Compare form': '动作对比', 'Good form': '标准动作',
  'Choose model': '选择模型', Natural: '自然', Anatomy: '解剖', Female: '女性', Male: '男性',
  'Athletic wear': '运动装', 'Muscle detail': '肌肉细节', 'Muscle highlights': '突出发力肌群',
  'Holding a dumbbell instead of bodyweight': '手持哑铃，非徒手',
  'Deficit variation': '垫高变式', 'Hip hinge drill': '髋铰链练习', 'Single leg': '单腿变式',
  'Heel and toe walks without weights': '无负重的脚跟与脚尖行走', 'Standard tempo': '常规速度',
  'Bar instead of a table': '用横杆代替桌子', 'Superman without the elbow pull': '超人式，不含屈肘下拉',
  'Includes both Y and T raises': '包含Y形和T形平举', 'Diamond hand position': '钻石手位',
  'Unweighted sit-up': '徒手仰卧起坐', 'Dumbbell instead of a plate': '用哑铃代替杠铃片',
  'Kettlebell instead of a dumbbell': '用壶铃代替哑铃',
  'Farmer carry shows the hold, not the high-knee march': '农夫行走仅示范持铃姿势，不含高抬腿踏步',
  'Cable resistance instead of bodyweight': '使用绳索阻力，非徒手',
  'Training day': '训练日', 'Program week': '训练周', 'Full body A': '全身 A',
  'Full body B': '全身 B', 'Full body C': '全身 C', 'Upper A': '上肢 A', 'Upper B': '上肢 B',
  'Lower A': '下肢 A', 'Lower B': '下肢 B', Push: '推力训练', Pull: '拉力训练', Upper: '上肢',
  'What do you want?': '训练目标', Strength: '增强力量', 'Feel better': '改善状态',
  'How long have you trained?': '训练经验', New: '刚开始', '6+ months': '半年以上',
  '2+ years': '两年以上', 'Days a week': '每周训练天数', 'What do you have?': '可用器械',
  'No gear': '徒手', Dumbbells: '哑铃', 'Full gym': '健身房', 'Time per session': '每次时长',
  'Extra focus': '重点部位', Even: '均衡', 'Glutes and legs': '臀腿', 'Upper body': '上肢',
  '4 Days + 10K Steps': '每周4天 + 每天一万步', 'Full Gym': '健身房', 'Home · No Gear': '居家徒手',
  'Gym + Outdoors': '健身房和户外', 'Home or Gym': '居家或健身房',
  Goal: '目标', Sex: '性别', Activity: '活动量', 'Cut (-450 kcal)': '减脂（-450 千卡）',
  'Recomp (Maint.)': '塑形（维持热量）', 'Lean Bulk (+300)': '增肌（+300 千卡）',
  Sedentary: '久坐', 'Light (1–2d)': '轻度（每周1至2天）', 'Moderate (3–5d)': '中度（每周3至5天）',
  'High (6d)': '高强度（每周6天）', cut: '减脂', recomp: '塑形', bulk: '增肌', all: '全部',
  'Recompose steadily — drop fat while building lean muscle & weekly strength': '稳步改善体成分，减脂的同时增加肌肉、提升力量',
  'Est. -4.5 to -5.5 kg body fat over 12 weeks while preserving lean muscle': '预计12周内减少4.5至5.5公斤体脂，同时保留肌肉',
  'Est. +2.5 to +3.5 kg lean mass gain over 12 weeks with progressive overload': '配合渐进负荷训练，预计12周内增加2.5至3.5公斤瘦体重',
};

export function chinese(text: string) {
  return translations[text] ?? text
    .replace(/^(\d+) Days \/ Week$/, '每周$1天')
    .replace(/^(\d+) min$/, '$1分钟')
    .replace(/^(\d+) s$/, '$1秒');
}
