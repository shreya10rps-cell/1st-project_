import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function Landing() {
  const navigate = useNavigate();

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>AI-Proctored Examination System</h1>
        <p style={styles.subtitle}>Secure, reliable, and automated exam monitoring powered by Face-API</p>
      </header>

      <div style={styles.cardContainer}>
        {/* Student Card */}
        <div style={styles.card}>
          <div style={styles.icon}>🎓</div>
          <h2 style={styles.cardTitle}>For Students</h2>
          <p style={styles.cardText}>Access your assigned exams, verify your identity via webcam, and take your tests securely.</p>
          <button style={{...styles.button, ...styles.studentBtn}} onClick={() => navigate('/student-login')}>
            Enter Student Portal
          </button>
        </div>

        {/* Teacher Card */}
        <div style={styles.card}>
          <div style={styles.icon}>🧑‍🏫</div>
          <h2 style={styles.cardTitle}>For Teachers</h2>
          <p style={styles.cardText}>Create exams, manage student rosters, view proctoring logs, and review flag violations.</p>
          <button style={{...styles.button, ...styles.teacherBtn}} onClick={() => navigate('/teacher-dashboard')}>
            Enter Teacher Dashboard
          </button>
        </div>
      </div>

      <footer style={styles.footer}>
        <p>&copy; {new Date().getFullYear()} AI Exam Proctor. All rights reserved.</p>
      </footer>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    backgroundColor: '#f4f6f9',
    fontFamily: 'Segoe UI, Tahoma, Geneva, Verdana, sans-serif',
    padding: '20px',
  },
  header: {
    textAlign: 'center',
    marginBottom: '40px',
  },
  title: {
    fontSize: '2.5rem',
    color: '#1a202c',
    marginBottom: '10px',
  },
  subtitle: {
    fontSize: '1.1rem',
    color: '#4a5568',
  },
  cardContainer: {
    display: 'flex',
    gap: '30px',
    maxWidth: '900px',
    width: '100%',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '12px',
    boxShadow: '0 4px 6px rgba(0,0,0,0.05), 0 10px 15px rgba(0,0,0,0.1)',
    padding: '30px',
    flex: '1',
    minWidth: '280px',
    maxWidth: '400px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    transition: 'transform 0.2s',
  },
  icon: {
    fontSize: '3.5rem',
    marginBottom: '15px',
  },
  cardTitle: {
    fontSize: '1.5rem',
    color: '#2d3748',
    marginBottom: '15px',
  },
  cardText: {
    color: '#718096',
    lineHeight: '1.6',
    marginBottom: '25px',
    flexGrow: 1,
  },
  button: {
    width: '100%',
    padding: '12px 20px',
    fontSize: '1rem',
    fontWeight: 'bold',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    transition: 'background-color 0.2s',
  },
  studentBtn: {
    backgroundColor: '#3182ce',
    color: '#fff',
  },
  teacherBtn: {
    backgroundColor: '#38a169',
    color: '#fff',
  },
  footer: {
    marginTop: '60px',
    color: '#a0aec0',
    fontSize: '0.9rem',
  }
};