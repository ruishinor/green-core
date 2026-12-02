// UUIDv5 values generated once using namespace 1d259580-54ae-4fea-b9a6-6cb37d86e511.
// Each immutable semantic seed has a reserved local item identity. Do not reorder
// the existing translation slots or reuse an identity for a different task.
export const TEMPLATE_SEED_IDS = {
  cleanup: [
    "1edfff77-6304-58c3-9072-60d91997b72a", // scope
    "78658f35-54b5-5648-986b-b902814d2508", // meeting
    "daab3178-5064-5f8f-8813-42bb14fab5f5", // equipment
    "e763d57e-2c8c-547f-9c1c-793d4d3342f3", // closeout
  ],
  search: [
    "2e602ade-cd68-5971-b6ff-b6d521cfb6c6", // lead
    "736cc473-8f6f-555f-97fb-8e33e1c8182c", // area
    "9ffea61d-0728-5c50-aaaa-9f00a61693e5", // communications
    "6efe00aa-5ec6-57df-bf4f-5d4478a7854e", // review
  ],
  event: [
    "55c1ad4b-bc58-55b7-a5ec-b551b94d6d7a", // responsibility
    "91d62595-52cc-524a-9646-000babff431e", // access
    "1ef8f44d-2d2a-5048-938e-058329898d44", // equipment
    "c6babbff-a4e2-5928-a19c-65b2788caa24", // review
  ],
  shelter: [
    "04ad94b8-307d-55ce-ae61-be9e3787cb80", // permission
    "28d8cb32-f7cf-5001-8c70-57872a342117", // access
    "14a0f663-52ef-59b7-aac2-a9e7ebcd8499", // needs
    "5b2f08fb-ffa2-5300-af4f-05c75c2f804c", // followup
  ],
  household: [
    "005fed09-96fa-56da-8cf3-91968d37f958", // supplies
    "af94adc8-0b83-5a5e-a7f6-ef29467851fa", // warmth
    "652ce25f-aac8-5c53-8fc7-ebf9dc47639a", // contact
    "96ff0c85-2e53-5ace-bcef-a4d2a72dacc6", // equipment
    "48bfe58e-ad85-5583-bef2-f221d88f0756", // review
  ],
} as const;
export type TemplateId = keyof typeof TEMPLATE_SEED_IDS;
const reserved: ReadonlySet<string> = new Set(Object.values(TEMPLATE_SEED_IDS).flat());
export function isTemplateSeedId(id: string): boolean { return reserved.has(id); }
