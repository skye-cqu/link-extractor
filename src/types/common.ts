/** 后端统一响应结构 */
export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

/** 分页结构 */
export interface Paged<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/** 列表筛选用的状态：进行中包含 uploading / processing / pending */
export type TaskListStatus = "processing" | "completed" | "failed";
