import { MediaLibrary } from '../media';
import { PageHeader } from '../kit';

export default function MediaManager() {
  return (
    <div>
      <PageHeader title="Media Manager" subtitle="Upload photos and videos once, then reuse them anywhere. Photos are resized and converted to efficient WEBP automatically; EXIF location data is removed. Files that are in use cannot be deleted." />
      <MediaLibrary mode="manage" />
    </div>
  );
}
