-- ================================================
-- FAHEEM STUDENT MANAGEMENT SYSTEM
-- Oracle Database 19c Setup Script
-- COMPLETE WORKING VERSION FOR SYS SCHEMA
-- ================================================

-- ================================================
-- CLEANUP: Drop existing objects
-- ================================================
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE marks CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE course_enrollments CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE teacher_courses CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE courses CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE login_attempts CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE users CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE users_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE login_attempts_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE courses_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE teacher_courses_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE course_enrollments_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP SEQUENCE marks_seq';
EXCEPTION WHEN OTHERS THEN NULL;
END;
/

-- ================================================
-- USERS TABLE
-- ================================================
CREATE TABLE users (
    id NUMBER PRIMARY KEY,
    username VARCHAR2(50) UNIQUE NOT NULL,
    password VARCHAR2(255) NOT NULL,
    role VARCHAR2(20) NOT NULL CHECK (role IN ('admin', 'teacher', 'student')),
    full_name VARCHAR2(100) NOT NULL,
    email VARCHAR2(100) NOT NULL,
    created_date DATE DEFAULT SYSDATE,
    is_locked NUMBER DEFAULT 0 CHECK (is_locked IN (0, 1)),
    lock_until DATE DEFAULT NULL
);

-- Create sequence for users
CREATE SEQUENCE users_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- LOGIN ATTEMPTS TABLE
-- ================================================
CREATE TABLE login_attempts (
    id NUMBER PRIMARY KEY,
    username VARCHAR2(50) NOT NULL,
    attempt_time DATE DEFAULT SYSDATE,
    ip_address VARCHAR2(50),
    success NUMBER DEFAULT 0 CHECK (success IN (0, 1))
);

-- Create sequence for login_attempts
CREATE SEQUENCE login_attempts_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- COURSES TABLE
-- ================================================
CREATE TABLE courses (
    id NUMBER PRIMARY KEY,
    course_code VARCHAR2(20) UNIQUE NOT NULL,
    course_name VARCHAR2(100) NOT NULL,
    description VARCHAR2(500),
    credits NUMBER DEFAULT 3,
    created_date DATE DEFAULT SYSDATE,
    created_by NUMBER,
    CONSTRAINT fk_courses_created_by FOREIGN KEY (created_by) REFERENCES users(id)
);

CREATE SEQUENCE courses_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- TEACHER_COURSES TABLE
-- ================================================
CREATE TABLE teacher_courses (
    id NUMBER PRIMARY KEY,
    teacher_id NUMBER NOT NULL,
    course_id NUMBER NOT NULL,
    assigned_date DATE DEFAULT SYSDATE,
    assigned_by NUMBER,
    status VARCHAR2(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    CONSTRAINT fk_teacher_courses_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_teacher_courses_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_teacher_courses_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id),
    CONSTRAINT uq_teacher_course UNIQUE (teacher_id, course_id)
);

CREATE SEQUENCE teacher_courses_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- COURSE_ENROLLMENTS TABLE
-- ================================================
CREATE TABLE course_enrollments (
    id NUMBER PRIMARY KEY,
    student_id NUMBER NOT NULL,
    course_id NUMBER NOT NULL,
    enrollment_date DATE DEFAULT SYSDATE,
    status VARCHAR2(20) DEFAULT 'active' CHECK (status IN ('active', 'dropped', 'completed')),
    CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_enrollments_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT uq_student_course UNIQUE (student_id, course_id)
);

CREATE SEQUENCE course_enrollments_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- MARKS TABLE
-- ================================================
CREATE TABLE marks (
    id NUMBER PRIMARY KEY,
    student_id NUMBER NOT NULL,
    course_id NUMBER NOT NULL,
    teacher_id NUMBER NOT NULL,
    marks_obtained NUMBER NOT NULL CHECK (marks_obtained >= 0 AND marks_obtained <= 100),
    total_marks NUMBER DEFAULT 100,
    exam_type VARCHAR2(50) DEFAULT 'final' CHECK (exam_type IN ('quiz', 'midterm', 'final', 'assignment', 'project')),
    remarks VARCHAR2(200),
    entry_date DATE DEFAULT SYSDATE,
    CONSTRAINT fk_marks_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_marks_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_marks_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE SEQUENCE marks_seq START WITH 1 INCREMENT BY 1 NOCACHE NOCYCLE;

-- ================================================
-- Insert Sample Users with explicit IDs (using sequences)
-- ================================================
INSERT INTO users (id, username, password, role, full_name, email, is_locked) 
VALUES (users_seq.NEXTVAL, 'admin', 'temp_password_will_be_hashed', 'admin', 'Administrator', 'admin@faheem.com', 0);

INSERT INTO users (id, username, password, role, full_name, email, is_locked) 
VALUES (users_seq.NEXTVAL, 'faheem', 'temp_password_will_be_hashed', 'student', 'Faheem Ahmed', 'faheem@faheem.com', 0);

INSERT INTO users (id, username, password, role, full_name, email, is_locked) 
VALUES (users_seq.NEXTVAL, 'sara', 'temp_password_will_be_hashed', 'student', 'Sara Khan', 'sara@faheem.com', 0);

INSERT INTO users (id, username, password, role, full_name, email, is_locked) 
VALUES (users_seq.NEXTVAL, 'prof_ahmed', 'temp_password_will_be_hashed', 'teacher', 'Prof. Ahmed Malik', 'ahmed@faheem.com', 0);

INSERT INTO users (id, username, password, role, full_name, email, is_locked) 
VALUES (users_seq.NEXTVAL, 'prof_ali', 'temp_password_will_be_hashed', 'teacher', 'Prof. Ali Hassan', 'ali@faheem.com', 0);

-- ================================================
-- Insert Sample Courses with explicit IDs
-- ================================================
INSERT INTO courses (id, course_code, course_name, description, credits, created_by) 
VALUES (courses_seq.NEXTVAL, 'CS101', 'Introduction to Computer Science', 'Basic concepts of computer science and programming', 3, 1);

INSERT INTO courses (id, course_code, course_name, description, credits, created_by) 
VALUES (courses_seq.NEXTVAL, 'CS201', 'Data Structures', 'Advanced data structures and algorithms', 4, 1);

INSERT INTO courses (id, course_code, course_name, description, credits, created_by) 
VALUES (courses_seq.NEXTVAL, 'MATH101', 'Calculus I', 'Differential and integral calculus', 3, 1);

INSERT INTO courses (id, course_code, course_name, description, credits, created_by) 
VALUES (courses_seq.NEXTVAL, 'ENG101', 'English Composition', 'Academic writing and communication', 2, 1);

-- ================================================
-- Assign Courses to Teachers with explicit IDs
-- ================================================
INSERT INTO teacher_courses (id, teacher_id, course_id, assigned_by, status) 
VALUES (teacher_courses_seq.NEXTVAL, 4, 1, 1, 'active');

INSERT INTO teacher_courses (id, teacher_id, course_id, assigned_by, status) 
VALUES (teacher_courses_seq.NEXTVAL, 4, 2, 1, 'active');

INSERT INTO teacher_courses (id, teacher_id, course_id, assigned_by, status) 
VALUES (teacher_courses_seq.NEXTVAL, 5, 3, 1, 'active');

INSERT INTO teacher_courses (id, teacher_id, course_id, assigned_by, status) 
VALUES (teacher_courses_seq.NEXTVAL, 5, 4, 1, 'active');

-- ================================================
-- Enroll Students in Courses with explicit IDs
-- ================================================
INSERT INTO course_enrollments (id, student_id, course_id, status) 
VALUES (course_enrollments_seq.NEXTVAL, 2, 1, 'active');

INSERT INTO course_enrollments (id, student_id, course_id, status) 
VALUES (course_enrollments_seq.NEXTVAL, 2, 3, 'active');

INSERT INTO course_enrollments (id, student_id, course_id, status) 
VALUES (course_enrollments_seq.NEXTVAL, 3, 1, 'active');

INSERT INTO course_enrollments (id, student_id, course_id, status) 
VALUES (course_enrollments_seq.NEXTVAL, 3, 2, 'active');

INSERT INTO course_enrollments (id, student_id, course_id, status) 
VALUES (course_enrollments_seq.NEXTVAL, 3, 4, 'active');

-- ================================================
-- Insert Sample Marks with explicit IDs
-- ================================================
INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
VALUES (marks_seq.NEXTVAL, 2, 1, 4, 85, 100, 'final', 'Excellent performance');

INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
VALUES (marks_seq.NEXTVAL, 2, 3, 5, 78, 100, 'midterm', 'Good effort');

INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
VALUES (marks_seq.NEXTVAL, 3, 1, 4, 92, 100, 'final', 'Outstanding work');

INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
VALUES (marks_seq.NEXTVAL, 3, 2, 4, 88, 100, 'quiz', 'Well done');

INSERT INTO marks (id, student_id, course_id, teacher_id, marks_obtained, total_marks, exam_type, remarks) 
VALUES (marks_seq.NEXTVAL, 3, 4, 5, 75, 100, 'assignment', 'Satisfactory');

-- Commit the changes
COMMIT;

PROMPT
PROMPT ================================================
PROMPT Database setup completed successfully!
PROMPT ================================================
PROMPT Tables created:
PROMPT   - users (5 sample users)
PROMPT   - login_attempts
PROMPT   - courses (4 sample courses)
PROMPT   - teacher_courses (4 assignments)
PROMPT   - course_enrollments (5 enrollments)
PROMPT   - marks (5 marks entries)
PROMPT ================================================
PROMPT NOTE: Triggers cannot be created in SYS schema.
PROMPT The Node.js backend handles ID generation manually.
PROMPT ================================================
