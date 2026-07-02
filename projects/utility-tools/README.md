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

### Check Progress (Web):
Open `projects/utility-tools/dashboard.html` in your browser. (Note: For best results, use a local live server or ensure CORS allows local file fetching).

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
