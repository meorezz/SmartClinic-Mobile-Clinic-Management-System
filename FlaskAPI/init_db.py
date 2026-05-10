"""
Initialize the SmartClinicDB database and create all tables.

Run this script once to set up the database:
    python init_db.py
"""
import pyodbc
import os
from dotenv import load_dotenv

load_dotenv()

DB_SERVER = os.getenv("DB_SERVER", "DESKTOP-TMC0KEH")
DB_NAME = os.getenv("DB_NAME", "SmartClinicDB")
DB_DRIVER = os.getenv("DB_DRIVER", "ODBC Driver 17 for SQL Server")
DB_USERNAME = os.getenv("DB_USERNAME", "sa")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")


def create_database():
    """Create the SmartClinicDB database if it doesn't exist."""
    conn_str = (
        f"DRIVER={{{DB_DRIVER}}};"
        f"SERVER={DB_SERVER};"
        f"DATABASE=master;"
        f"UID={DB_USERNAME};"
        f"PWD={DB_PASSWORD};"
        f"TrustServerCertificate=yes;"
    )
    try:
        conn = pyodbc.connect(conn_str, autocommit=True)
        cursor = conn.cursor()

        # Check if database exists
        cursor.execute(f"SELECT db_id('{DB_NAME}')")
        result = cursor.fetchone()

        if result[0] is None:
            print(f"Creating database '{DB_NAME}'...")
            cursor.execute(f"CREATE DATABASE [{DB_NAME}]")
            print(f"Database '{DB_NAME}' created successfully!")
        else:
            print(f"Database '{DB_NAME}' already exists.")

        cursor.close()
        conn.close()
    except Exception as e:
        print(f"Error connecting to SQL Server: {e}")
        raise


def create_tables():
    """Create all tables using Flask-SQLAlchemy."""
    from app import create_app, db

    app = create_app()
    with app.app_context():
        db.create_all()
        print("All tables created successfully!")


if __name__ == "__main__":
    print("=" * 50)
    print("SmartClinic Database Initialization")
    print("=" * 50)
    print(f"Server: {DB_SERVER}")
    print(f"Database: {DB_NAME}")
    print(f"Driver: {DB_DRIVER}")
    print(f"Auth: SQL Server Authentication (User: {DB_USERNAME})")
    print("=" * 50)

    create_database()
    create_tables()

    print("\nDatabase initialization complete!")
    print("You can now run the Flask API with: python run.py")
