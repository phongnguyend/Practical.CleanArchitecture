import ActionIcon from "../ActionIcon/ActionIcon";
interface Props {
  totalItems: number;
  currentPage: number;
  pageSize: number;
  pageSelected: (page: number) => void;
  disabled?: boolean;
  itemLabel?: string;
}
export default function Pagination({
  totalItems,
  currentPage,
  pageSize,
  pageSelected,
  disabled = false,
  itemLabel = "records",
}: Props) {
  return (
    <div className="mobile-pagination">
      <p>
        Page {currentPage} &middot; {totalItems} {itemLabel}
      </p>
      <div>
        <button
          className="btn btn-secondary"
          disabled={disabled || currentPage <= 1}
          onClick={() => pageSelected(currentPage - 1)}
        >
          <ActionIcon action="previous" />
          Previous
        </button>
        <button
          className="btn btn-secondary"
          disabled={disabled || currentPage * pageSize >= totalItems}
          onClick={() => pageSelected(currentPage + 1)}
        >
          <ActionIcon action="next" />
          Next
        </button>
      </div>
    </div>
  );
}
