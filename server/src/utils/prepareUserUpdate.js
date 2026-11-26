const User = require('../models/User');

// Loads a user and applies name/email/password changes in memory.
// The caller saves it (user.save()) once everything else is validated.
module.exports = async function prepareUserUpdate(userId, { name, email, password }) {
  const user = await User.findById(userId).select('+password');
  if (!user) return { error: 'Linked login account not found', status: 404 };

  if (email && email.toLowerCase().trim() !== user.email) {
    const taken = await User.exists({ email: email.toLowerCase().trim(), _id: { $ne: user._id } });
    if (taken) return { error: 'Email already exists', status: 409 };
    user.email = email;
  }
  if (name) user.name = name;
  if (password) user.password = password; // hashed automatically on save
  return { user };
};
