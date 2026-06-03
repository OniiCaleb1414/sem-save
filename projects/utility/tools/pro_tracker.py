#!/usr/bin/env python3
"""
Pro Progress Tracker - Enhanced Version
Features: Date tracking, batch operations, enhanced visuals
"""

import json
import os
import sys
from datetime import datetime, timedelta

def get_base_dir():
    """Get the base directory of the utility tools"""
    return os.path.dirname(os.path.abspath(__file__))

def get_data_file():
    """Get the path to the progress data file"""
    base_dir = get_base_dir()
    return os.path.join(base_dir, 'pro_progress_data.json')

def load_progress_data():
    """Load progress data from JSON file"""
    data_file = get_data_file()
    if os.path.exists(data_file):
        try:
            with open(data_file, 'r', encoding='utf-8') as f:
                return json.load(f)
        except Exception as e:
            return {}
    return {}

def save_progress_data(data):
    """Save progress data to JSON file"""
    data_file = get_data_file()
    try:
        with open(data_file, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        return True
    except Exception as e:
        return False

def load_topics_from_file(filename):
    """Load topics from a text file"""
    topics_dir = os.path.join(get_base_dir(), '..', '..', 'learning', 'module-topics', 'topics')
    filepath = os.path.join(topics_dir, filename)
    topics = []
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line.startswith('-'):
                    topic = line[1:].strip()
                    if topic:
                        topics.append(topic)
    except Exception as e:
        return []
    return topics

def initialize_subject_data():
    """Initialize data for all subjects if not present"""
    data = load_progress_data()

    # Subjects configuration with exam dates
    subjects = {
        'COS212': ('COS 212 - Data Structures', 'cos212_topics.txt', '2026-06-08'),
        'NMC': ('NMC - Material Science', 'nmc_topics.txt', '2026-06-09'),
        'EBN': ('EBN - Electrical Circuits', 'ebn_topics.txt', '2026-06-10')
    }

    # Initialize each subject
    for subject_key, (subject_name, topic_file, exam_date) in subjects.items():
        if subject_key not in data:
            topics = load_topics_from_file(topic_file)
            # Initialize with completion dates (null means not completed)
            completed_data = []
            for i in range(len(topics)):
                completed_data.append({
                    'completed': False,
                    'completed_date': None,
                    'last_reviewed': None
                })
            data[subject_key] = {
                'name': subject_name,
                'topics': topics,
                'exam_date': exam_date,
                'completed': completed_data
            }

    # Save initialized data
    if data:
        save_progress_data(data)

    return data

def print_header(title="", width=60):
    """Print a simple header"""
    print("=" * width)
    if title:
        print(title)
        print("=" * width)
    else:
        print("PRO PROGRESS TRACKER")
        print("=" * width)

def format_date(date_str):
    """Format date string for display"""
    if not date_str:
        return "------------"
    try:
        dt = datetime.fromisoformat(date_str)
        return dt.strftime("%m/%d")
    except:
        return date_str

def days_until(exam_date_str):
    """Calculate days until exam"""
    if not exam_date_str:
        return "??"
    try:
        exam_date = datetime.fromisoformat(exam_date_str).date()
        today = datetime.now().date()
        delta = exam_date - today
        return max(0, delta.days)
    except:
        return "??"

def display_subject_progress(subject_key):
    """Display progress for a specific subject with enhanced info"""
    data = load_progress_data()

    if subject_key not in data:
        print(f"No data found for subject {subject_key}")
        return

    subject = data[subject_key]
    name = subject['name']
    topics = subject['topics']
    completed_data = subject['completed']
    exam_date = subject.get('exam_date')

    print_header(name)

    # Exam info
    days_left = days_until(exam_date)
    exam_info = f"Exam: {exam_date} ({days_left} days left)" if exam_date else "No exam date"
    print(f"{exam_info}")
    print("-" * 50)

    # Show topics with completion dates
    print("Topics:")
    print("-" * 50)
    for i, topic_data in enumerate(completed_data, 1):
        topic = topics[i-1]
        status = "[DONE]" if topic_data['completed'] else "[TODO]"
        completed_date = format_date(topic_data['completed_date'])
        last_reviewed = format_date(topic_data['last_reviewed'])

        # Truncate long topics
        display_topic = topic[:40] + ("..." if len(topic) > 40 else "")

        print(f"{i:2d}. {status} {display_topic}")
        if topic_data['completed']:
            print(f"     Completed: {completed_date} | Last reviewed: {last_reviewed}")
        print()

    # Progress summary
    total = len(topics)
    done = sum(1 for t in completed_data if t['completed'])
    if total > 0:
        percentage = (done / total * 100)
        filled = int(25 * done / total)
        bar = "█" * filled + "░" * (25 - filled)
        print(f"Progress: [{bar}] {done}/{total} ({percentage:.1f}%)")

        # Recent activity
        recent_completions = []
        for i, t in enumerate(completed_data):
            if t['completed'] and t['completed_date']:
                recent_completions.append((i+1, t['completed_date']))

        if recent_completions:
            # Sort by date descending (most recent first)
            recent_completions.sort(key=lambda x: x[1], reverse=True)
            recent_str = ", ".join([f"#{idx}" for idx, _ in recent_completions[:3]])
            print(f"Recent: {recent_str}")
    else:
        print("\nNo topics found")

def update_topic_status(subject_key, topic_numbers, mark_complete=True):
    """Update the status of specific topic(s)"""
    data = load_progress_data()

    if subject_key not in data:
        print(f"Subject {subject_key} not found")
        return False

    topics = data[subject_key]['topics']
    max_topic = len(topics)

    # Validate all topic numbers
    invalid_nums = [n for n in topic_numbers if n < 1 or n > max_topic]
    if invalid_nums:
        print(f"Invalid topic numbers: {invalid_nums}. Valid range: 1-{max_topic}")
        return False

    # Update status for each topic
    updated_count = 0
    for topic_num in topic_numbers:
        index = topic_num - 1
        old_status = data[subject_key]['completed'][index]['completed']

        # Only update if status is changing
        if old_status != mark_complete:
            data[subject_key]['completed'][index]['completed'] = mark_complete
            if mark_complete:
                data[subject_key]['completed'][index]['completed_date'] = datetime.now().isoformat()
                data[subject_key]['completed'][index]['last_reviewed'] = datetime.now().isoformat()
            else:
                # When marking incomplete, clear completion date but keep last reviewed?
                data[subject_key]['completed'][index]['completed_date'] = None
                # Keep last reviewed for tracking when it was last looked at

            updated_count += 1

    # Save the data
    if save_progress_data(data):
        action = "completed" if mark_complete else "marked as incomplete"
        if updated_count == 1:
            topic_name = topics[topic_numbers[0]-1]
            display_name = topic_name[:40] + ("..." if len(topic_name) > 40 else "")
            print(f">>> Topic {topic_numbers[0]} {action}: {display_name}")
        else:
            print(f">>> {updated_count} topics {action}: {topic_numbers}")
        return True
    else:
        print("!!! Failed to save progress")
        return False

def show_all_progress():
    """Show progress for all subjects with exam info"""
    data = load_progress_data()

    if not data:
        print("No progress data found")
        return

    print_header("OVERALL PROGRESS DASHBOARD")

    subjects = {
        'COS212': ('COS 212 - Data Structures', '##



# Module Progress Tracker - Pro Version

Ready to use! This enhanced tracker includes:
- Date tracking for when topics were completed
- Exam date countdowns
- Batch topic operations
- Enhanced visual progress display
- Progress statistics

## Usage:

### Check Progress:
```bash
python pro_tracker.py showall
```

### View Specific Module:
```bash
python pro_tracker.py show COS212
```

### Mark Topics Complete:
```bash
# Single topic
python pro_tracker.py complete COS212 1

# Multiple topics (batch)
python pro_tracker.py complete COS212 1 2 3 4 5

# Range (if you want to implement this later)
# python pro_tracker.py complete COS212 1-5
```

### Mark Topics Incomplete:
```bash
python pro_tracker.py incomplete COS212 1
```

### Quick Stats:
The showall view includes:
- Progress bars with visual indicators
- Days until each exam
- Completion percentages
- Recent activity tracking

## Data Storage:
Your progress is automatically saved in `pro_progress_data.json` in the same directory.

## Features:
✅ Date tracking for completion/review
✅ Batch topic operations
✅ Exam countdown timers
✅ Visual progress bars
✅ Persistent JSON storage
✅ Clean, readable interface
✅ Error handling and validation

The tracker is designed to be fast, efficient, and focused on what matters for your exam preparation.
"""