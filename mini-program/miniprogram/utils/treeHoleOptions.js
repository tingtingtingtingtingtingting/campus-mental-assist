const MOOD_OPTIONS = [
  { value: 'happy', emoji: '😊', label: '开心' },
  { value: 'sad', emoji: '😢', label: '难过' },
  { value: 'anxious', emoji: '😰', label: '焦虑' },
  { value: 'angry', emoji: '😤', label: '生气' },
  { value: 'confused', emoji: '😕', label: '迷茫' },
  { value: 'peaceful', emoji: '😌', label: '平静' }
]

const EMOTION_TAGS = [
  { label: '全部', emoji: '🌈' },
  { label: '焦虑', emoji: '😰' },
  { label: '难过', emoji: '😢' },
  { label: '压力', emoji: '😤' },
  { label: '迷茫', emoji: '😶‍🌫️' },
  { label: '孤独', emoji: '🥺' },
  { label: '开心', emoji: '😊' },
  { label: '感恩', emoji: '🙏' },
  { label: '期待', emoji: '✨' }
]

function getMoodEmoji(mood) {
  const target = MOOD_OPTIONS.find((item) => item.value === mood)
  return target ? target.emoji : '😐'
}

function getTagEmoji(tag) {
  const target = EMOTION_TAGS.find((item) => item.label === tag)
  return target ? target.emoji : '🏷️'
}

module.exports = {
  MOOD_OPTIONS,
  EMOTION_TAGS,
  PUBLISH_TAGS: EMOTION_TAGS.filter((item) => item.label !== '全部'),
  getMoodEmoji,
  getTagEmoji
}
