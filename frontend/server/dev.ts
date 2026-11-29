import app from './index';

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`StudyMate Express server running on port ${PORT}`);
});
