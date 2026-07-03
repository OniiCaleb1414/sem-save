#!/usr/bin/env python3
# Progress tracker utility for exam preparation.
"""
Pro Progress Tracker - Enhanced Version
Features: Date tracking, batch operations, enhanced visuals
"""

import json
import os
import sys
import webbrowser
import http.server
import socketserver
import threading
import functools
from datetime import datetime, timedelta

def get_base_dir():
    """Get the base directory of the utility tools"""
    return os.path.dirname(os.path.abspath(__file__))

def get_data_file():
    """Get the path to the progress data file"""
    base_dir = get_base_dir()
    return os.path.join(base_dir, 'pro_progress_data.json')

def load_progress_data():
    """Load progress data from JSON file and ensure schema consistency"""
    data_file = get_data_file()
    if os.path.exists(data_file):
        try:
            with open(data_file, 'r', encoding='utf-8') as f:
                data = json.load(f)

            # Migration: Ensure all topics have a rating field and assessments exist
            modified = False
            for subject in data.values():
                for comp in subject.get('completed', []):
                    if 'rating' not in comp:
                        comp['rating'] = 0
                        modified = True
                if 'assessments' not in subject:
                    subject['assessments'] = {
                        "components": [
                            {
                                "name": "Semester Mark",
                                "weight": 0.5,
                                "mark": None,
                                "sub_components": [
                                    {"name": "Assignments/Tests", "weight": 0.3, "mark": None},
                                    {"name": "Semester Tests", "weight": 0.7, "mark": None}
                                ]
                            },
                            {
                                "name": "Examination Mark",
                                "weight": 0.5,
                                "mark": None
                            }
                        ]
                    }
                    modified = True

            if modified:
                save_progress_data(data)

            return data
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
    # From projects/utility-tools/ to root/learning/module-topics/topics/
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

def add_subject(subject_key, subject_name, topic_file, exam_date):
    """Add a new subject to the progress data"""
    data = load_progress_data()

    if subject_key in data:
        print(f"Subject {subject_key} already exists.")
        return False

    topics = load_topics_from_file(topic_file)
    if not topics:
        print(f"No topics found in {topic_file}. Please check the file.")
        return False

    completed_data = []
    for _ in range(len(topics)):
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

    if save_progress_data(data):
        print(f">>> Subject {subject_key} added successfully!")
        return True
    return False

def initialize_subject_data():
    """Initialize data for all default subjects if not present"""
    data = load_progress_data()

    # Subjects configuration with exam dates
    subjects = {
        'COS212': ('COS 212 - Data Structures', 'cos212_topics.txt', '2026-06-08'),
        'NMC': ('NMC - Material Science', 'nmc_topics.txt', '2026-06-09'),
        'EBN': ('EBN - Electrical Circuits', 'ebn_topics.txt', '2026-06-10')
    }

    modified = False
    # Initialize each subject
    for subject_key, (subject_name, topic_file, exam_date) in subjects.items():
        if subject_key not in data:
            topics = load_topics_from_file(topic_file)
            if not topics:
                continue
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
            modified = True

    # Save initialized data
    if modified:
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

def start_web_dashboard():
    """Start a local server and open the dashboard in the browser"""
    port = 8000
    base_dir = get_base_dir()

    # Custom handler to serve from the specific directory and handle API calls
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            return # Disable logging to stdout for cleaner output

        def do_POST(self):
            if self.path == '/api/modify':
                content_length = int(self.headers['Content-Length'])
                post_data = self.rfile.read(content_length)
                try:
                    request = json.loads(post_data.decode('utf-8'))
                    action = request.get('action')
                    success = False

                    data = load_progress_data()

                    if action == 'add':
                        key = request.get('key').upper()
                        name = request.get('name')
                        topic_file = request.get('topic_file')
                        manual_topics = request.get('topics')
                        exam_date = request.get('exam_date')

                        topics = manual_topics if manual_topics else load_topics_from_file(topic_file)
                        if topics:
                            completed_data = [{
                                'completed': False,
                                'completed_date': None,
                                'last_reviewed': None,
                                'rating': 0
                            } for _ in range(len(topics))]
                            data[key] = {
                                'name': name,
                                'topics': topics,
                                'exam_date': exam_date,
                                'completed': completed_data
                            }
                            success = save_progress_data(data)

                    elif action == 'edit':
                        key = request.get('key').upper()
                        if key in data:
                            if 'name' in request: data[key]['name'] = request['name']
                            if 'exam_date' in request: data[key]['exam_date'] = request['exam_date']
                            success = save_progress_data(data)

                    elif action == 'modify_topic':
                        key = request.get('key').upper()
                        topic_index = request.get('index')
                        topic_action = request.get('topic_action')

                        if key in data and 0 <= topic_index < len(data[key]['topics']):
                            if topic_action == 'edit':
                                data[key]['topics'][topic_index] = request.get('value')
                                success = True
                            elif topic_action == 'delete':
                                data[key]['topics'].pop(topic_index)
                                data[key]['completed'].pop(topic_index)
                                success = True
                            elif topic_action == 'rate':
                                data[key]['completed'][topic_index]['rating'] = request.get('rating')
                                success = True
                            elif topic_action == 'toggle':
                                is_done = request.get('completed')
                                data[key]['completed'][topic_index]['completed'] = is_done
                                if is_done:
                                    now = datetime.now().isoformat()
                                    data[key]['completed'][topic_index]['completed_date'] = now
                                    data[key]['completed'][topic_index]['last_reviewed'] = now
                                else:
                                    data[key]['completed'][topic_index]['completed_date'] = None
                                success = True

                            if success:
                                success = save_progress_data(data)

                    elif action == 'update_assessment':
                        key = request.get('key').upper()
                        comp_idx = request.get('comp_idx')
                        sub_idx = request.get('sub_idx')
                        mark = request.get('mark')

                        if key in data:
                            comp = data[key]['assessments']['components'][comp_idx]
                            if sub_idx is not None:
                                comp['sub_components'][sub_idx]['mark'] = mark
                            else:
                                comp['mark'] = mark
                            success = save_progress_data(data)

                    elif action == 'add_topic':
                        key = request.get('key').upper()
                        if key in data:
                            data[key]['topics'].append(request.get('value'))
                            data[key]['completed'].append({
                                'completed': False,
                                'completed_date': None,
                                'last_reviewed': None,
                                'rating': 0
                            })
                            success = save_progress_data(data)

                    elif action == 'delete':
                        key = request.get('key').upper()
                        if key in data:
                            del data[key]
                            success = save_progress_data(data)

                    if success:
                        self.send_response(200)
                        self.send_header('Content-type', 'application/json')
                        self.end_headers()
                        self.wfile.write(json.dumps({'status': 'success'}).encode('utf-8'))
                    else:
                        self.send_response(400)
                        self.end_headers()
                except Exception as e:
                    self.send_response(500)
                    self.end_headers()
                    print(f"!!! API Error: {e}")
            else:
                self.send_response(404)
                self.end_headers()

    def serve():
        socketserver.TCPServer.allow_reuse_address = True
        handler = functools.partial(Handler, directory=base_dir)
        try:
            with socketserver.TCPServer(("", port), handler) as httpd:
                print(f">>> Serving dashboard at http://localhost:{port}/dashboard.html")
                print(">>> Press Ctrl+C to stop the server")
                httpd.serve_forever()
        except OSError:
            print(f"!!! Error: Port {port} is already in use.")
            print(f"!!! You might already have a server running.")

    # Start server in a thread so we can open the browser
    thread = threading.Thread(target=serve, daemon=True)
    thread.start()

    # Give the server a moment to start
    import time
    time.sleep(1)

    # Open the browser (unless disabled)
    if os.environ.get("NO_BROWSER") != "1":
        try:
            webbrowser.open(f"http://localhost:{port}/dashboard.html")
        except Exception as e:
            print(f"!!! Could not open browser: {e}")

    # Keep the main thread alive while the server is running
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n>>> Server stopped.")

def show_all_progress():
    """Show progress for all subjects with exam info in a formatted table"""
    data = load_progress_data()

    if not data:
        print("No progress data found")
        return

    print_header("OVERALL PROGRESS DASHBOARD", width=85)

    # Table header
    print(f"{'CODE':<8} | {'SUBJECT NAME':<25} | {'PROGRESS BAR':<22} | {'%':<6} | {'DONE':<5} | {'EXAM':<10}")
    print("-" * 85)

    for subject_key, subject in data.items():
        name = subject['name']
        # Truncate long names for table
        display_name = name[:25]

        topics = subject['topics']
        completed_data = subject['completed']
        exam_date = subject.get('exam_date')

        total = len(topics)
        done = sum(1 for t in completed_data if t['completed'])
        days_left = days_until(exam_date)

        percentage = (done / total * 100) if total > 0 else 0
        filled = int(20 * done / total) if total > 0 else 0
        bar = "█" * filled + "░" * (20 - filled)

        print(f"{subject_key:<8} | {display_name:<25} | [{bar}] | {percentage:>5.1f}% | {done:>2}/{total:<2} | {exam_date} ({days_left}d)")

    print("=" * 85)

if __name__ == "__main__":
    # Ensure data is initialized
    if not os.path.exists(get_data_file()):
        initialize_subject_data()

    if len(sys.argv) < 2:
        print("Usage:")
        print("  python pro_tracker.py showall")
        print("  python pro_tracker.py show <subject>")
        print("  python pro_tracker.py complete <subject> <topic_numbers...>")
        print("  python pro_tracker.py incomplete <subject> <topic_numbers...>")
        sys.exit(1)

    command = sys.argv[1].lower()

    if command == "showall":
        show_all_progress()
    elif command == "web":
        start_web_dashboard()
    elif command == "addsubject":
        if len(sys.argv) < 6:
            print("Error: Missing arguments")
            print("Usage: python pro_tracker.py addsubject <key> <name> <topic_file> <exam_date>")
            print("Example: python pro_tracker.py addsubject MTH101 'Mathematics 101' mth101_topics.txt 2026-11-20")
        else:
            add_subject(sys.argv[2].upper(), sys.argv[3], sys.argv[4], sys.argv[5])
    elif command == "show":
        if len(sys.argv) < 3:
            print("Error: Subject key required")
        else:
            display_subject_progress(sys.argv[2].upper())
    elif command == "complete":
        if len(sys.argv) < 4:
            print("Error: Subject key and topic number(s) required")
        else:
            subject_key = sys.argv[2].upper()
            try:
                topic_numbers = [int(n) for n in sys.argv[3:]]
                update_topic_status(subject_key, topic_numbers, mark_complete=True)
            except ValueError:
                print("Error: Topic numbers must be integers")
    elif command == "incomplete":
        if len(sys.argv) < 4:
            print("Error: Subject key and topic number(s) required")
        else:
            subject_key = sys.argv[2].upper()
            try:
                topic_numbers = [int(n) for n in sys.argv[3:]]
                update_topic_status(subject_key, topic_numbers, mark_complete=False)
            except ValueError:
                print("Error: Topic numbers must be integers")
    else:
        print(f"Unknown command: {command}")
