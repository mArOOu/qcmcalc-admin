# QCMcalc Admin

The admin dashboard creates and edits exams stored in Firestore. Its answer-key editor supports multiple acceptable answer sets for one question: for example, add alternatives `A` and `B` so either choice is accepted.

## Removed questions and groups

- Mark a question as **Retirée** to keep it visible to students while excluding it from the score and denominator.
- Apply an inclusive question range to a named group (for example, questions 1–55 as `Théorie` and 56–80 as `Clinique`).
- Change an individual question's group afterward to support interleaved ranges and question-level overrides.
- The public calculator reports each non-empty group independently on a `/20` scale.

These settings are saved with the exam as `removedQuestions` (question-number array) and `questionGroups` (question-number-to-group-name map). Older exam records without these fields continue to work.
