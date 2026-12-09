import { Router } from "express";
import { listTasks, createTask, updateTask, deleteTask } from "../controllers/taskController.js";
import validate from "../middleware/validate.js";
import requireAuth from "../middleware/authMiddleware.js";
import requireRoles from "../middleware/requireRoles.js";
import { taskSchema, taskUpdateSchema } from "../validators/schemas.js";
import { ACTIVITY_ROLES } from "../utils/roles.js";

const router = Router();
const requireTaskManager = requireRoles(...ACTIVITY_ROLES.MANAGE_TASKS);

router.use(requireAuth); // every task route needs login

router.get("/", listTasks);
router.post("/", requireTaskManager, validate(taskSchema), createTask);
router.patch("/:id", validate(taskUpdateSchema), updateTask);
router.delete("/:id", requireTaskManager, deleteTask);

export default router;
