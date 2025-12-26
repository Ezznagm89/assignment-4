import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';

/**
 * @interface IUser
 * Defines the structure for a user object.
 */
export interface IUser {
  id: number;
  name: string;
  email: string;
  age: number;
}

// Determine the absolute path to users.json from the project root.
// process.cwd() ensures this path is resolved from where the Node.js process is started.
const USERS_FILE_PATH = join(process.cwd(), 'users.json');

/**
 * Reads user data from the users.json file.
 * If the file does not exist, it creates it with an empty array.
 * If the file is corrupted, it returns an empty array.
 * @returns {IUser[]} An array of user objects.
 */
export const readUsers = (): IUser[] => {
  try {
    if (!existsSync(USERS_FILE_PATH)) {
      console.warn(`users.json not found at ${USERS_FILE_PATH}. Creating an empty file.`);
      writeFileSync(USERS_FILE_PATH, '[]', 'utf-8'); // Create an empty JSON array if file doesn't exist
      return [];
    }
    const data = readFileSync(USERS_FILE_PATH, 'utf-8');
    // Handle empty file case or invalid JSON
    if (data.trim() === '') {
      return [];
    }
    return JSON.parse(data) as IUser[];
  } catch (error: any) {
    console.error('Error reading or parsing users.json:', error.message);
    // In case of parsing error or other issues, return an empty array to prevent app crash
    return [];
  }
};

/**
 * Writes user data to the users.json file.
 * @param {IUser[]} users The array of user objects to write.
 */
export const writeUsers = (users: IUser[]): void => {
  try {
    // Use 2 spaces for indentation for readability
    writeFileSync(USERS_FILE_PATH, JSON.stringify(users, null, 2), 'utf-8');
  } catch (error: any) {
    console.error('Error writing to users.json:', error.message);
  }
};