const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const Post = require('../models/Post');
const formatPosts = require('../utils/formatPosts');

const router = express.Router();

// GET /api/users  -> people you may want to follow
router.get('/', auth, async (req, res) => {
  try {
    const me = await User.findById(req.userId).select('following');
    const users = await User.find({ _id: { $ne: req.userId } })
      .select('username bio')
      .limit(20)
      .lean();
    const followingIds = me.following.map(String);
    res.json(users.map((u) => ({ ...u, isFollowing: followingIds.includes(String(u._id)) })));
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/users/me  -> update bio
router.put('/me', auth, async (req, res) => {
  try {
    const bio = (req.body.bio || '').slice(0, 160);
    await User.findByIdAndUpdate(req.userId, { bio });
    res.json({ bio });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/users/:id/follow  -> follow / unfollow (toggle)
router.post('/:id/follow', auth, async (req, res) => {
  try {
    if (req.params.id === req.userId)
      return res.status(400).json({ message: "You can't follow yourself" });
    const target = await User.findById(req.params.id);
    const me = await User.findById(req.userId);
    if (!target) return res.status(404).json({ message: 'User not found' });

    const already = me.following.some((id) => String(id) === req.params.id);
    if (already) {
      me.following.pull(target._id);
      target.followers.pull(me._id);
    } else {
      me.following.push(target._id);
      target.followers.push(me._id);
    }
    await me.save();
    await target.save();
    res.json({ isFollowing: !already, followers: target.followers.length });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET /api/users/:username  -> profile + posts
router.get('/:username', auth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username }).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });
    const posts = await Post.find({ user: user._id })
      .sort({ createdAt: -1 })
      .populate('user', 'username')
      .lean();
    res.json({
      _id: user._id,
      username: user.username,
      bio: user.bio,
      followers: user.followers.length,
      following: user.following.length,
      isFollowing: user.followers.some((id) => String(id) === req.userId),
      isMe: String(user._id) === req.userId,
      posts: await formatPosts(posts, req.userId),
    });
  } catch {
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;
