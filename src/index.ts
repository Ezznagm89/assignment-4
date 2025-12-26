import express, { Request, Response, NextFunction } from "express";
import { readUsers, writeUsers, IUser } from "./utils/fileHelpers.js"; // Explicit .js extension for Node.16 ES Module compatibility
import dotenv from "dotenv"; // For loading environment variables

// Load environment variables from .env file
dotenv.config();

const app = express();
// Get the port from environment variables, default to 3000
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON request bodies
app.use(express.json());

// --- API Routes ---

// Optional: Root route for a basic server check
app.get("/", (req: Request, res: Response) => {
  res.send("User API is running!");
});

/**
 * POST /users
 * Creates a new user.
 * Requires: name, email, age in request body.
 * Ensures: email uniqueness, generates an ID.
 */
app.post("/users", (req: Request, res: Response) => {
  try {
    const { name, email, age } = req.body;

    // Input validation: Check if all required fields are present
    if (!name || !email || age === undefined) {
      return res
        .status(400)
        .json({ message: "Name, email, and age are required." });
    }

    const users = readUsers();

    // Check for duplicate email
    const emailExists = users.some((user) => user.email === email);
    if (emailExists) {
      return res.status(409).json({ message: "Email already exists." });
    }

    // Generate a unique ID based on the maximum existing ID or start from 1
    const newId =
      users.length > 0 ? Math.max(...users.map((user) => user.id)) + 1 : 1;

    // Ensure age is a number
    const parsedAge = parseInt(age as string);
    if (isNaN(parsedAge)) {
      return res.status(400).json({ message: "Age must be a valid number." });
    }

    const newUser: IUser = {
      id: newId,
      name: name as string,
      email: email as string,
      age: parsedAge,
    };

    users.push(newUser);
    writeUsers(users); // Persist the updated users array to the JSON file

    res
      .status(201)
      .json({ message: "User added successfully.", user: newUser });
  } catch (error: any) {
    console.error("Error creating user:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * GET /users
 * Retrieves all users from the users.json file.
 */
app.get("/users", (req: Request, res: Response) => {
  try {
    const users = readUsers();
    res.status(200).json(users);
  } catch (error: any) {
    console.error("Error fetching all users:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * GET /users/:id
 * Retrieves a single user by their ID.
 * ID can be passed as a URL parameter.
 */
app.get("/users/:id", (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);

    // Validate if ID is a valid number
    if (isNaN(id)) {
      return res
        .status(400)
        .json({ message: "Invalid user ID provided. ID must be a number." });
    }

    const users = readUsers();
    const user = users.find((u) => u.id === id);

    if (!user) {
      return res.status(404).json({ message: `User with ID ${id} not found.` });
    }

    res.status(200).json(user);
  } catch (error: any) {
    console.error("Error fetching user by ID:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * GET /users/getByName?name=XX
 * Retrieves users whose names match the provided query parameter (case-insensitive).
 */
app.get("/users/getByName", (req: Request, res: Response) => {
  try {
    const { name } = req.query;

    // Input validation: Check if name query parameter is provided
    if (!name || typeof name !== "string" || name.trim() === "") {
      return res
        .status(400)
        .json({
          message:
            "Name query parameter is required and must be a non-empty string.",
        });
    }

    const users = readUsers();
    const searchName = name.toLowerCase();
    const filteredUsers = users.filter(
      (user) => user.name.toLowerCase().includes(searchName) // Case-insensitive partial match
    );

    if (filteredUsers.length === 0) {
      return res
        .status(404)
        .json({ message: `No users found with name containing "${name}".` });
    }

    res
      .status(200)
      .json({ message: "Users retrieved successfully.", users: filteredUsers });
  } catch (error: any) {
    console.error("Error fetching users by name:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * GET /users/filter?minAge=XX
 * Retrieves users whose age is greater than or equal to the provided minimum age.
 */
app.get("/users/filter", (req: Request, res: Response) => {
  try {
    const minAge = parseInt(req.query.minAge as string);

    // Input validation: Check if minAge is a valid number
    if (isNaN(minAge)) {
      return res
        .status(400)
        .json({
          message: 'Valid "minAge" query parameter (a number) is required.',
        });
    }

    const users = readUsers();
    const filteredUsers = users.filter((user) => user.age >= minAge);

    res
      .status(200)
      .json({
        message: "Filtered users retrieved successfully.",
        users: filteredUsers,
      });
  } catch (error: any) {
    console.error("Error filtering users by age:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * DELETE /users/:id and DELETE /users
 * Deletes a user by ID. ID can be provided as a URL parameter or in the request body.
 * Supports both `/users/:id` and `/users` (with ID in the body).
 */
app.delete(["/users/:id", "/users"], (req: Request, res: Response) => {
  try {
    // ID can come from URL parameters or the request body
    const idParam = req.params.id
      ? parseInt(req.params.id as string)
      : undefined;
    const idBody = req.body.id ? parseInt(req.body.id as string) : undefined;
    const idToDelete = idParam || idBody; // Prefer param ID, fallback to body ID

    // Validate if an ID to delete was provided and is a valid number
    if (idToDelete === undefined || isNaN(idToDelete)) {
      return res
        .status(400)
        .json({
          message:
            "User ID is required for deletion (via URL parameter or request body).",
        });
    }

    let users = readUsers();
    const initialLength = users.length;
    // Filter out the user with the specified ID
    users = users.filter((user) => user.id !== idToDelete);

    // If no user was removed, it means the ID was not found
    if (users.length === initialLength) {
      return res
        .status(404)
        .json({ message: `User with ID ${idToDelete} not found.` });
    }

    writeUsers(users); // Persist changes
    res.status(200).json({ message: "User deleted successfully." });
  } catch (error: any) {
    console.error("Error deleting user:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

/**
 * PATCH /users/:id
 * Updates an existing user by ID. Allows partial updates (name, email, or age).
 * Ensures email uniqueness if email is updated.
 */
app.patch("/users/:id", (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id as string);
    const { name, email, age } = req.body;

    // Validate if ID is a valid number
    if (isNaN(id)) {
      return res
        .status(400)
        .json({ message: "Invalid user ID provided. ID must be a number." });
    }

    // Check if at least one field is provided for update
    if (name === undefined && email === undefined && age === undefined) {
      return res
        .status(400)
        .json({
          message:
            "At least one field (name, email, or age) is required for update.",
        });
    }

    const users = readUsers();
    const userIndex = users.findIndex((u) => u.id === id);

    // Check if the user exists
    if (userIndex === -1) {
      return res.status(404).json({ message: `User with ID ${id} not found.` });
    }

    const userToUpdate = { ...users[userIndex] }; // Create a copy to modify

    // Update name if provided
    if (name !== undefined) {
      userToUpdate.name = name as string;
    }

    // Update age if provided
    if (age !== undefined) {
      const parsedAge = parseInt(age as string);
      if (isNaN(parsedAge)) {
        return res
          .status(400)
          .json({ message: "Invalid age provided. Age must be a number." });
      }
      userToUpdate.age = parsedAge;
    }

    // Update email if provided, with uniqueness check (excluding the current user)
    if (email !== undefined) {
      const emailExists = users.some(
        (user, index) => user.email === (email as string) && index !== userIndex
      );
      if (emailExists) {
        return res
          .status(409)
          .json({ message: "Email already exists for another user." });
      }
      userToUpdate.email = email as string;
    }

    users[userIndex] = userToUpdate; // Replace the old user object with the updated one
    writeUsers(users); // Persist changes

    res
      .status(200)
      .json({ message: "User updated successfully.", user: userToUpdate });
  } catch (error: any) {
    console.error("Error updating user:", error);
    res
      .status(500)
      .json({ message: "Internal server error.", error: error.message });
  }
});

// Catch-all route for handling undefined endpoints (404 Not Found)
app.use((req: Request, res: Response, next: NextFunction) => {
  res
    .status(404)
    .json({ message: "Page Not Found. The requested URL does not exist." });
});

// Start the server and listen for incoming requests
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
