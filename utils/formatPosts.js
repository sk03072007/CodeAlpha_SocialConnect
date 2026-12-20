const Comment = require('../models/Comment');

// Turns raw posts into the shape the frontend needs
module.exports = async function formatPosts(posts, uid) {
  const ids = posts.map((p) => p._id);
  const agg = await Comment.aggregate([
    { $match: { post: { $in: ids } } },
    { $group: { _id: '$post', n: { $sum: 1 } } },
  ]);
  const counts = {};
  agg.forEach((a) => (counts[String(a._id)] = a.n));

  return posts.map((p) => ({
    _id: p._id,
    text: p.text,
    createdAt: p.createdAt,
    user: { _id: p.user._id, username: p.user.username },
    likes: p.likes.length,
    likedByMe: p.likes.some((l) => String(l) === String(uid)),
    commentCount: counts[String(p._id)] || 0,
  }));
};
