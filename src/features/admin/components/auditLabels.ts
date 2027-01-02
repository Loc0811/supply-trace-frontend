import { formatDateTime } from '@shared/utils/format';

export const auditEntityLabels: Record<string, string> = {
  "USER": "Tài khoản",
  "AUTH_SESSION": "Phiên đăng nhập",
  "COMPANY": "Công ty",
  "COMPANY_JOIN_REQUEST": "Yêu cầu gia nhập công ty",
  "COMPANY_MEMBERSHIP": "Nhân viên công ty",
  "OWNERSHIP_TRANSFER": "Chuyển quyền sở hữu",
  "COMPANY_ROLE": "Vai trò công ty",
  "WORKSPACE_ROLE": "Vai trò không gian",
  "WORKSPACE": "Không gian làm việc",
  "UNIT": "Đơn vị tính",
  "LOCATION": "Địa điểm",
  "PRODUCT": "Sản phẩm",
  "PRODUCT_MAPPING": "Liên kết sản phẩm",
  "PRODUCTION": "Chu kỳ và mẫu hoạt động",
  "JOURNAL": "Nhật ký sản xuất",
  "CERTIFICATE": "Chứng nhận",
  "EXTRACTION_JOB": "Tác vụ đọc PDF bằng AI",
  "FILE": "Tệp đính kèm",
  "SUPPLY_ORDER": "Đơn cung cấp",
  "SUPPLY_INVITATION": "Lời mời cung cấp",
  "SUPPLY_AWARD": "Kết quả chọn nhà cung cấp",
  "BATCH": "Lô hàng",
  "TRIP": "Chuyến vận chuyển",
  "VEHICLE": "Phương tiện",
  "GOODS_RECEIPT": "Phiếu nhận hàng",
  "TRACE_PUBLICATION": "Công bố truy xuất",
  "KAFKA_TOPIC": "Hàng đợi sự kiện"
};

// Grouped by the entityType recorded by BE, which may differ from the action prefix.
export const auditActionsByEntity: Record<string, Record<string, string>> = {
  "USER": {
    "USER_REGISTERED": "Đăng ký tài khoản",
    "USER_PROFILE_UPDATED": "Cập nhật thông tin cá nhân",
    "USER_REACTIVATED": "Mở khóa tài khoản",
    "USER_SUSPENDED": "Khóa tài khoản",
    "LOGIN": "Đăng nhập",
    "LOGOUT": "Đăng xuất",
    "PASSWORD_CHANGED": "Đổi mật khẩu",
    "PASSWORD_RESET_COMPLETED": "Đặt lại mật khẩu",
    "EMAIL_VERIFIED": "Xác minh email"
  },
  "AUTH_SESSION": {
    "SESSION_ROTATED": "Gia hạn phiên đăng nhập",
    "REFRESH_REUSE_DETECTED": "Phát hiện sử dụng lại phiên đăng nhập"
  },
  "COMPANY": {
    "COMPANY_CREATED": "Tạo công ty",
    "COMPANY_UPDATED": "Cập nhật công ty",
    "COMPANY_REACTIVATED": "Mở khóa công ty",
    "COMPANY_SUSPENDED": "Khóa công ty",
    "COMPANY_LEFT": "Rời công ty",
    "BUNDLE_ENABLED": "Bật gói chức năng",
    "BUNDLE_DISABLED": "Tắt gói chức năng",
    "COMPANY_OWNERSHIP_TRANSFERRED": "Chuyển quyền sở hữu công ty"
  },
  "COMPANY_JOIN_REQUEST": {
    "COMPANY_JOIN_REQUESTED": "Yêu cầu gia nhập công ty",
    "COMPANY_JOIN_APPROVED": "Duyệt gia nhập công ty",
    "COMPANY_JOIN_REJECTED": "Từ chối gia nhập công ty"
  },
  "COMPANY_MEMBERSHIP": {
    "MEMBER_REACTIVATED": "Kích hoạt lại nhân viên",
    "MEMBER_SUSPENDED": "Tạm khóa nhân viên",
  },
  "OWNERSHIP_TRANSFER": {
    "COMPANY_OWNERSHIP_TRANSFER_REQUESTED": "Yêu cầu chuyển quyền sở hữu",
    "COMPANY_OWNERSHIP_TRANSFER_CANCELLED": "Hủy yêu cầu chuyển quyền sở hữu",
    "COMPANY_OWNERSHIP_TRANSFER_REJECTED": "Từ chối chuyển quyền sở hữu",
  },
  "COMPANY_ROLE": {
    "ROLE_CREATED": "Tạo vai trò",
    "ROLE_UPDATED": "Cập nhật vai trò",
    "ROLE_PERMISSIONS_CHANGED": "Thay đổi quyền của vai trò",
    "MEMBER_ROLES_CHANGED": "Thay đổi vai trò thành viên"
  },
  "WORKSPACE_ROLE": {
    "ROLE_CREATED": "Tạo vai trò",
    "ROLE_UPDATED": "Cập nhật vai trò",
    "ROLE_PERMISSIONS_CHANGED": "Thay đổi quyền của vai trò",
    "MEMBER_ROLES_CHANGED": "Thay đổi vai trò thành viên"
  },
  "WORKSPACE": {
    "WORKSPACE_CREATED": "Tạo không gian làm việc",
    "WORKSPACE_UPDATED": "Cập nhật không gian làm việc",
    "WORKSPACE_JOIN_REQUESTED": "Yêu cầu tham gia không gian",
    "WORKSPACE_JOIN_APPROVED": "Duyệt tham gia không gian",
    "WORKSPACE_JOIN_REJECTED": "Từ chối tham gia không gian",
    "WORKSPACE_CEILING_CHANGED": "Thay đổi giới hạn quyền đối tác",
    "WORKSPACE_COMPANY_REACTIVATED": "Kích hoạt lại đối tác",
    "WORKSPACE_COMPANY_REMOVED": "Gỡ đối tác khỏi không gian",
    "WORKSPACE_COMPANY_SUSPENDED": "Tạm đình chỉ đối tác",
    "WORKSPACE_MEMBER_ASSIGNED": "Thêm thành viên vào không gian",
    "WORKSPACE_MEMBER_REVOKED": "Gỡ thành viên khỏi không gian"
  },
  "UNIT": {
    "UNIT_CREATED": "Tạo đơn vị tính",
    "UNIT_UPDATED": "Cập nhật đơn vị tính"
  },
  "LOCATION": {
    "LOCATION_CREATED": "Tạo địa điểm",
    "LOCATION_UPDATED": "Cập nhật địa điểm"
  },
  "PRODUCT": {
    "SUPPLIER_PRODUCT_CREATED": "Tạo sản phẩm cung cấp",
    "SUPPLIER_PRODUCT_UPDATED": "Cập nhật sản phẩm cung cấp",
    "WORKSPACE_PRODUCT_CREATED": "Tạo sản phẩm không gian",
    "WORKSPACE_PRODUCT_UPDATED": "Cập nhật sản phẩm không gian",
  },
  "PRODUCT_MAPPING": {
    "MAPPING_REQUESTED": "Đề xuất liên kết sản phẩm",
    "MAPPING_APPROVED": "Duyệt liên kết sản phẩm",
    "MAPPING_REJECTED": "Từ chối liên kết sản phẩm",
    "MAPPING_DISABLED": "Ngừng liên kết sản phẩm"
  },
  "PRODUCTION": {
    "PRODUCTION_CYCLE_CREATED": "Tạo chu kỳ sản xuất",
    "PRODUCTION_CYCLE_UPDATED": "Cập nhật chu kỳ sản xuất",
    "ACTIVITY_TYPE_CREATED": "Tạo mẫu hoạt động",
    "ACTIVITY_TYPE_UPDATED": "Cập nhật mẫu hoạt động",
    "ACTIVITY_VERSION_CREATED": "Tạo phiên bản mẫu hoạt động"
  },
  "JOURNAL": {
    "JOURNAL_CREATED": "Tạo nhật ký sản xuất",
    "JOURNAL_REVISION_CREATED": "Tạo bản sửa nhật ký",
    "JOURNAL_SUBMITTED": "Gửi duyệt nhật ký",
    "JOURNAL_APPROVED": "Phê duyệt nhật ký",
    "JOURNAL_REJECTED": "Trả lại nhật ký để sửa"
  },
  "CERTIFICATE": {
    "CERTIFICATE_CREATED": "Tạo chứng nhận",
    "CERTIFICATE_REVISION_CREATED": "Tạo phiên bản chứng nhận",
    "CERTIFICATE_SUBMITTED": "Gửi duyệt chứng nhận",
    "CERTIFICATE_APPROVED": "Phê duyệt chứng nhận",
    "CERTIFICATE_REJECTED": "Từ chối chứng nhận",
    "CERTIFICATE_REVOKED": "Thu hồi chứng nhận"
  },
  "EXTRACTION_JOB": {
    "AI_EXTRACTION_REQUESTED": "Yêu cầu AI đọc PDF",
  },
  "FILE": {
    "FILE_UPLOAD_REQUESTED": "Yêu cầu tải tệp lên",
    "FILE_VERIFIED": "Xác minh tệp đã tải lên"
  },
  "SUPPLY_ORDER": {
    "SUPPLY_ORDER_CREATED": "Tạo đơn cung cấp",
    "SUPPLY_ORDER_UPDATED": "Cập nhật đơn cung cấp",
    "SUPPLY_ORDER_PUBLISHED": "Phát hành đơn cung cấp",
    "SUPPLY_ORDER_BIDDING_OPENED": "Mở đấu thầu cung cấp",
    "SUPPLY_ORDER_CANCELLED": "Hủy đơn cung cấp",
    "SUPPLY_BID_SUBMITTED": "Nộp báo giá cung cấp",
    "SUPPLY_BID_WITHDRAWN": "Rút báo giá cung cấp",
    "SUPPLY_BIDDING_CLOSED": "Đóng nhận báo giá cung cấp",
    "SUPPLY_BIDDING_REOPENED": "Mở lại đấu thầu cung cấp"
  },
  "SUPPLY_INVITATION": {
    "SUPPLY_INVITATION_SENT": "Gửi lời mời cung cấp",
    "SUPPLY_INVITATION_CANCELLED": "Hủy lời mời cung cấp",
    "SUPPLY_INVITATION_REJECTED": "Từ chối lời mời cung cấp",
  },
  "SUPPLY_AWARD": {
    "SUPPLY_ORDER_AWARDED": "Chọn nhà cung cấp",
    "SUPPLY_AWARD_REVOKED": "Thu hồi kết quả chọn nhà cung cấp"
  },
  "BATCH": {
    "BATCH_PREPARATION_UPDATED": "Cập nhật chuẩn bị lô hàng",
    "BATCH_CERTIFICATES_UPDATED": "Cập nhật chứng nhận lô hàng",
    "BATCH_READY": "Chốt lô sẵn sàng"
  },
  "TRIP": {
    "TRIP_CREATED": "Tạo chuyến vận chuyển",
    "TRIP_STOP_ADDED": "Thêm điểm giao",
    "TRIP_STOPS_REORDERED": "Đổi thứ tự điểm giao",
    "TRIP_STOP_REMOVED": "Xóa điểm giao",
    "TRIP_CARGO_ADDED": "Thêm lô hàng vào chuyến",
    "TRIP_CARGO_RELEASED": "Gỡ lô hàng khỏi chuyến",
    "TRIP_MANIFEST_LOCKED": "Chốt danh sách hàng",
    "TRIP_CANCELLED": "Hủy chuyến vận chuyển",
    "TRANSPORT_ASSIGNED_INTERNAL": "Chọn tự vận chuyển",
    "TRANSPORT_INVITED": "Mời nhà xe vận chuyển",
    "TRANSPORT_INVITATION_CANCELLED": "Hủy lời mời nhà xe",
    "TRANSPORT_INVITATION_REJECTED": "Từ chối lời mời vận chuyển",
    "TRANSPORT_BIDDING_OPENED": "Mở đấu thầu vận tải",
    "TRANSPORT_BID_SUBMITTED": "Nộp báo giá vận tải",
    "TRANSPORT_BID_WITHDRAWN": "Rút báo giá vận tải",
    "TRANSPORT_BIDDING_CLOSED": "Đóng nhận báo giá vận tải",
    "TRANSPORT_AWARDED": "Chọn nhà xe vận chuyển",
    "TRANSPORT_AWARD_REVOKED": "Thu hồi nhà xe vận chuyển",
    "TRIP_ASSIGNED": "Phân công xe và tài xế",
    "TRIP_STARTED": "Khởi hành chuyến",
    "TRIP_STOP_ARRIVED": "Báo đến điểm giao",
  },
  "VEHICLE": {
    "VEHICLE_UPDATED": "Cập nhật phương tiện",
  },
  "GOODS_RECEIPT": {
    "GOODS_RECEIVED": "Xác nhận nhận hàng"
  },
  "TRACE_PUBLICATION": {
    "TRACE_PUBLICATION_CHANGED": "Thay đổi công bố truy xuất"
  },
  "KAFKA_TOPIC": {
    "DLT_REPLAYED": "Gửi xử lý lại sự kiện lỗi"
  }
};

export const auditActionLabels: Record<string, string> = Object.fromEntries(Object.values(auditActionsByEntity).flatMap(Object.entries));

export const auditDetailLabels: Record<string, string> = {
  "toUserId": "Người nhận quyền",
  "fromUserId": "Người chuyển quyền",
  "bundle": "Gói chức năng",
  "previousStatus": "Trạng thái cũ",
  "status": "Trạng thái mới",
  "reason": "Lý do",
  "batchId": "Lô hàng",
  "receivedQuantity": "Số lượng thực nhận",
  "unitPrice": "Đơn giá",
  "revision": "Phiên bản",
  "revisionId": "Bản sửa",
  "revisionNumber": "Số phiên bản",
  "versionNumber": "Số phiên bản",
  "allDevices": "Tất cả thiết bị",
  "topic": "Topic nguồn",
  "targetTopic": "Topic đích",
  "transferId": "Yêu cầu chuyển quyền",
  "workspaceId": "Không gian làm việc",
  "companyId": "Công ty",
  "userId": "Người dùng",
  "actorUserId": "Người thao tác",
  "orderId": "Đơn cung cấp",
  "invitationId": "Lời mời",
  "awardId": "Kết quả lựa chọn",
  "bidId": "Báo giá",
  "tripId": "Chuyến vận chuyển",
  "stopId": "Điểm giao",
  "assignmentId": "Phân công vận chuyển",
  "supplierCompanyId": "Nhà cung cấp",
  "receiptId": "Phiếu nhận hàng",
  "fileId": "Tệp đính kèm",
  "jobId": "Tác vụ AI",
  "publicationId": "Bản công bố truy xuất",
  "requestedBy": "Người gửi yêu cầu",
  "selectedBy": "Người lựa chọn",
  "selectedAt": "Thời điểm lựa chọn",
  "receivedAt": "Thời điểm nhận hàng",
  "recordedAt": "Thời điểm ghi nhận",
  "createdAt": "Thời điểm tạo",
  "startedOn": "Ngày bắt đầu",
  "unitCode": "Đơn vị tính",
  "replayedCount": "Số sự kiện đã gửi lại",
  "skippedCount": "Số sự kiện bỏ qua",
  "acknowledgementUncertain": "Chưa xác nhận được kết quả gửi",
  "errorCode": "Mã lỗi",
  "attemptCount": "Số lần xử lý",
  "sourceEventId": "Sự kiện nguồn",
  "selectionId": "Lần lựa chọn",
  "name": "Tên",
  "code": "Mã",
  "description": "Mô tả",
  "address": "Địa chỉ",
  "plateNumber": "Biển số xe",
  "scope": "Phạm vi",
  "reviewNote": "Ý kiến xét duyệt",
  "revocationReason": "Lý do thu hồi",
  "latitude": "Vĩ độ",
  "longitude": "Kinh độ",
  "value": "Giá trị",
  "permissions": "Quyền hạn",
  "roleIds": "Vai trò",
  "preparedQuantity": "Số lượng chuẩn bị",
  "requestedQuantity": "Số lượng yêu cầu",
  "transportWeightKg": "Khối lượng vận chuyển (kg)"
};

const valueLabels: Record<string, string> = {
  "SUPPLY": "Cung cấp / Sản xuất",
  "TRANSPORT": "Vận chuyển",
  "DISTRIBUTION": "Phân phối",
  "ACTIVE": "Hoạt động",
  "INACTIVE": "Ngừng hoạt động",
  "SUSPENDED": "Tạm khóa",
  "ARCHIVED": "Đã lưu trữ",
  "DISABLED": "Vô hiệu hóa",
  "PENDING": "Chờ xử lý",
  "APPROVED": "Đã duyệt",
  "REJECTED": "Đã từ chối",
  "ACCEPTED": "Đã chấp nhận",
  "CANCELLED": "Đã hủy",
  "EXPIRED": "Đã hết hạn",
  "LEFT": "Đã rời",
  "DRAFT": "Bản nháp",
  "SUBMITTED": "Chờ duyệt",
  "COMPLETED": "Hoàn tất",
  "REVOKED": "Đã thu hồi",
  "PREPARING": "Đang chuẩn bị",
  "READY": "Sẵn sàng",
  "ALLOCATED": "Đã xếp vào chuyến",
  "IN_TRANSIT": "Đang vận chuyển",
  "RECEIVED": "Đã nhận hàng",
  "REJECTED_ON_DELIVERY": "Đã từ chối nhận hàng",
  "PUBLISHED": "Đã công bố",
  "QUEUED": "Đang xếp hàng",
  "PROCESSING": "Đang xử lý",
  "FAILED": "Thất bại",
  "DIRECT": "Mời trực tiếp",
  "BIDDING": "Đấu thầu",
  "INTERNAL": "Tự vận chuyển",
  "CARRIER_ASSIGNED": "Đã chọn nhà xe",
  "MANIFEST_LOCKED": "Đã chốt danh sách hàng",
  "OPEN_DIRECT": "Đang mời trực tiếp",
  "OPEN_FOR_BIDDING": "Đang mở thầu",
  "BIDDING_CLOSED": "Đã đóng nhận báo giá",
  "AWARDED": "Đã chọn",
  "NOT_SELECTED": "Không được chọn",
  "WITHDRAWN": "Đã rút",
  "MAINTENANCE": "Đang bảo dưỡng",
  "SUPPLIER_ARRANGED": "Nhà cung cấp lo vận chuyển",
  "BUYER_PICKUP": "Bên mua lo vận chuyển"
};

const systemOnlyEntities = new Set(['USER', 'AUTH_SESSION', 'UNIT', 'KAFKA_TOPIC']);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const shortAuditId = (id: string) => id.length > 16 ? id.slice(0, 8) + '…' + id.slice(-4) : id;

export function readableAuditCode(code: string) {
  const words = code.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').trim().toLocaleLowerCase('vi');
  return words ? words[0].toLocaleUpperCase('vi') + words.slice(1) : 'Chưa xác định';
}
const labelOf = (labels: Record<string, string>, code: string) => Object.hasOwn(labels, code) ? labels[code] : undefined;
export const auditActionLabel = (code: string) => labelOf(auditActionLabels, code) ?? readableAuditCode(code);
export const auditEntityLabel = (code: string) => labelOf(auditEntityLabels, code) ?? readableAuditCode(code);
export const auditDetailLabel = (code: string) => labelOf(auditDetailLabels, code) ?? readableAuditCode(code);

export function auditEntityOptions(companyScope: boolean) {
  return Object.entries(auditEntityLabels).filter(([value]) => !companyScope || !systemOnlyEntities.has(value))
    .map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, 'vi'));
}
export function auditActionOptions(entityType: string, companyScope: boolean) {
  const groups = Object.entries(auditActionsByEntity).filter(([type]) =>
    (!companyScope || !systemOnlyEntities.has(type)) && (!entityType || type === entityType));
  return [...new Map(groups.flatMap(([, actions]) => Object.entries(actions)).map(([value, label]) => [value, { value, label }])).values()]
    .sort((a, b) => a.label.localeCompare(b.label, 'vi'));
}
export function formatAuditValue(value: unknown, depth = 0): string {
  if (value == null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (typeof value === 'number') return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 6 }).format(value);
  if (typeof value === 'string') {
    const label = labelOf(valueLabels, value);
    if (label) return label;
    if (uuid.test(value)) return shortAuditId(value);
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value))) return formatDateTime(value);
    return value;
  }
  if (depth >= 3) return 'Xem trong thông tin kỹ thuật';
  if (Array.isArray(value)) return value.length ? value.map((entry) => formatAuditValue(entry, depth + 1)).join(', ') : '—';
  if (typeof value === 'object') return Object.entries(value).map(([key, entry]) =>
    auditDetailLabel(key) + ': ' + formatAuditValue(entry, depth + 1)).join('; ') || '—';
  return String(value);
}
