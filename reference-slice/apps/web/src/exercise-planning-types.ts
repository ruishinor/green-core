import {z} from "zod";
export const ExerciseTemplate=z.object({
 id:z.uuid(),label:z.string().trim().min(1).max(100),category:z.enum(["household","community","activity"]),
 tasks:z.array(z.string().trim().min(1).max(200)).min(1).max(20),
 revision:z.uuid()
}).strict().refine(row=>new Set(row.tasks.map(normalizeTask)).size===row.tasks.length,"Duplicate tasks");
export const normalizeTask=(value:string)=>value.trim().normalize("NFC").toLocaleLowerCase("nb-NO");
export type ExerciseTemplate=z.infer<typeof ExerciseTemplate>;
export type ExerciseTemplateInput=Pick<ExerciseTemplate,"label"|"category"|"tasks">;
export const EXERCISE_ROLES=["teamA","teamB","coordination","support"] as const;
export const ExerciseAssignment=z.object({taskId:z.uuid(),role:z.enum(EXERCISE_ROLES),revision:z.uuid()}).strict();
export type ExerciseAssignment=z.infer<typeof ExerciseAssignment>;
