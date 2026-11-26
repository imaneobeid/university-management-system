export const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const classLabel = (c) => (c ? `${c.name}${c.section ? ' - ' + c.section : ''}` : '');

// Weekly grid. Pass onEdit/onDelete to show admin buttons on each slot.
export default function TimetableGrid({
  entries,
  showClass = false,
  showTeacher = true,
  onEdit,
  onDelete,
  editingId,
}) {
  return (
    <div className="tt-scroll">
      <div className="tt-grid">
        {DAYS.map((day) => {
          const items = entries
            .filter((e) => e.day === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
          return (
            <div className="tt-col" key={day}>
              <div className="tt-day">{day}</div>
              {items.length === 0 && <div className="tt-empty">No lessons</div>}
              {items.map((e) => (
                <div key={e._id} className={`tt-slot ${editingId === e._id ? 'editing' : ''}`}>
                  <div className="tt-time">
                    {e.startTime} - {e.endTime}
                  </div>
                  <strong>{e.subject?.name}</strong>
                  {showClass && <div className="tt-meta">{classLabel(e.class)}</div>}
                  {showTeacher && <div className="tt-meta">{e.teacher?.name || 'No teacher'}</div>}
                  {e.room && <div className="tt-meta">Room {e.room}</div>}
                  {(onEdit || onDelete) && (
                    <div className="row-actions" style={{ marginTop: 8 }}>
                      {onEdit && (
                        <button className="btn edit" onClick={() => onEdit(e)}>
                          Edit
                        </button>
                      )}
                      {onDelete && (
                        <button className="btn danger" onClick={() => onDelete(e)}>
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
