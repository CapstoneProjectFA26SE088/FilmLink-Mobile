import { EmptyState } from '@/shared/ui';

export function ExpertArticlesSection() {
  return (
    <EmptyState
      testID="expert.articles.unavailable"
      title="Chưa có dữ liệu bài viết chuyên môn"
      description="Cổng quản lý cẩm nang Chuyên gia hiện chưa kết nối máy chủ."
    />
  );
}

export function ExpertMentorshipSection() {
  return (
    <EmptyState
      testID="expert.mentorship.unavailable"
      title="Chưa có câu hỏi cộng đồng"
      description="Cổng cố vấn hỏi đáp hiện chưa kết nối máy chủ."
    />
  );
}

export function ExpertWorkshopsSection() {
  return (
    <EmptyState
      testID="expert.workshops.unavailable"
      title="Chưa có lịch Workshop"
      description="Cổng quản lý sự kiện Workshop hiện chưa kết nối máy chủ."
    />
  );
}
