// Turns common Mongoose errors into friendly API responses
module.exports = (e, res, next) => {
  if (e.code === 11000) return res.status(409).json({ message: 'Already exists (duplicate entry)' });
  if (e.name === 'ValidationError' || e.name === 'CastError')
    return res.status(400).json({ message: e.message });
  next(e);
};
