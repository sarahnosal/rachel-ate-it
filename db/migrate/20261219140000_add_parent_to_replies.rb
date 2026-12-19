class AddParentToReplies < ActiveRecord::Migration[6.1]
  # A reply can answer another reply. It still points at the review or comment
  # the whole thread is under. Deleting a reply takes the answers to it along.
  def change
    add_reference :replies, :parent, foreign_key: { to_table: :replies, on_delete: :cascade }
  end
end
