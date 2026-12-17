# Replies under reviews and blog comments: one level, each under exactly one of the two.
class CreateReplies < ActiveRecord::Migration[6.1]
  def change
    create_table :replies do |t|
      t.references :user, null: false, foreign_key: true
      # Deleting a review or comment takes its thread with it.
      t.references :review, foreign_key: { on_delete: :cascade }
      t.references :comment, foreign_key: { on_delete: :cascade }
      t.text :body, null: false
      t.timestamps
      t.check_constraint "num_nonnulls(review_id, comment_id) = 1", name: "replies_one_parent"
    end
  end
end
