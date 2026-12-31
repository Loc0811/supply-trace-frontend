export interface ReceivingScope { companyId: string; workspaceId: string }
export interface ReceiptView {
  id: string; batchId: string; tripBatchId: string; workspaceId: string; expectedQuantity: number;
  receivedQuantity: number; shortageQuantity: number; unitId: string; receivedBy: string; receivedAt: string;
  note: string | null; podFileIds: string[];
}
export interface ReceiptInput { receivedQuantity: string; podFileIds: string[]; note?: string }
export interface InventoryEntry { id: string; workspaceProductId: string; batchId: string; receiptId: string; quantity: number; unitId: string; recordedAt: string }
export interface InventoryGroup { workspace_product_id: string; product_code: string; product_name: string; unit_id: string; unit_code: string; unit_name: string; total_received_quantity: number }
export interface InventorySummary { label: string; groups: InventoryGroup[] }
