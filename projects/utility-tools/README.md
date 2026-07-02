# Module Progress Tracker - Pro Version

Ready to use! This enhanced tracker includes:
- Date tracking for when topics were completed
- Exam date countdowns
- Batch topic operations
- Enhanced visual progress display
- Progress statistics

## Usage:

### Check Progress (CLI):
```bash
python3 projects/utility-tools/pro_tracker.py showall
```

### Manage Modules (Web):
```bash
python3 projects/utility-tools/pro_tracker.py web
```
This starts a local server and opens the graphical dashboard. From the website, you can:
- **Add** new modules using the "+ Add New Module" button. You can load topics from a file OR enter them manually in the text area.
- **Manage Topics**: Click a module's progress summary to expand the topic list.
- **Rate Topics**: Click the stars (1-5) next to each topic to rate your understanding.
- **Edit/Delete Topics**: Use the ✎ and × buttons to modify individual topics.
- **Edit Modules**: Use the "Edit" button on each card to update its name or exam date.
- **Delete Modules**: Use the "Delete" button.

### Add New Module:
```bash
python3 projects/utility-tools/pro_tracker.py addsubject <key> <name> <topic_file> <exam_date>
# Example:
python3 projects/utility-tools/pro_tracker.py addsubject MTH101 'Calculus I' mth101_topics.txt 2026-11-15
```

### View Specific Module:
```bash
python3 projects/utility-tools/pro_tracker.py show COS212
```

### Mark Topics Complete:
```bash
# Single topic
python3 projects/utility-tools/pro_tracker.py complete COS212 1

# Multiple topics (batch)
python3 projects/utility-tools/pro_tracker.py complete COS212 1 2 3 4 5
```

### Mark Topics Incomplete:
```bash
python3 projects/utility-tools/pro_tracker.py incomplete COS212 1
```

### Quick Stats:
The showall view includes:
- Progress bars with visual indicators
- Days until each exam
- Completion percentages
- Recent activity tracking

## Data Storage:
Your progress is automatically saved in `pro_progress_data.json` in the same directory as the script.

## Features:
- Date tracking for completion/review
- Batch topic operations
- Exam countdown timers
- Visual progress bars
- Persistent JSON storage
- Clean, readable interface
- Error handling and validation
