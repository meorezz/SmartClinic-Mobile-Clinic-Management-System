-- Migration: Add profile_picture column to [user] table
-- Run this script once against SmartClinicDB in SQL Server Management Studio
-- or via sqlcmd before restarting the Flask API.

USE SmartClinicDB;
GO

IF NOT EXISTS (
    SELECT 1
    FROM   INFORMATION_SCHEMA.COLUMNS
    WHERE  TABLE_NAME  = 'user'
    AND    COLUMN_NAME = 'profile_picture'
)
BEGIN
    ALTER TABLE [user]
        ADD profile_picture NVARCHAR(MAX) NULL;

    PRINT 'Column profile_picture added to [user] table.';
END
ELSE
BEGIN
    PRINT 'Column profile_picture already exists – skipping.';
END
GO
