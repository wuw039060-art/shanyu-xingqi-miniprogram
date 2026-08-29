function createDemoReply(input) {
  const text = String(input || '').trim()
  if (/想死|不想活|结束生命|自杀/.test(text)) return '听起来你现在非常难受。请先离开危险的地方，马上去找身边可信任的大人陪着你；如果有立即危险，请拨打 110、120 或 12356。小程序不能代替紧急帮助。'
  if (/篮球|投篮|足球|体育|跑步/.test(text)) return '听起来你很在意运动里的这次进步。第一次做到的时候，你最开心的是哪一刻？'
  if (/数学|英语|作业|考试|学习|听写/.test(text)) return '你愿意把学习上的事告诉我，已经是在认真面对它了。今天最想先解决的是哪一小部分？'
  if (/妈妈|爸爸|奶奶|爷爷|家人|想家/.test(text)) return '想念家人时，心里可能会又暖又有点空。最近和家人在一起的哪件小事，你最想再经历一次？'
  if (/同学|朋友|欺负|吵架|孤单/.test(text)) return '和同伴相处不顺时确实会让人难受。我在听——刚才发生的事情里，哪一部分最让你在意？'
  if (/开心|高兴|表扬|成功|进步/.test(text)) return '这真是一件值得记住的小事！如果把今天的开心画成一颗星，你会给它取什么名字？'
  const preview = text.length > 18 ? `${text.slice(0, 18)}……` : text
  return `我听见你说“${preview}”。这件事现在最让你在意的是什么？你可以慢慢告诉我。`
}
module.exports = { createDemoReply }
