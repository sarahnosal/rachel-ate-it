# Photos Rachel uploads for new blog posts, kept in the database like baked good
# photos. The original posts use bundled pictures instead.
class CreateBlogPhotos < ActiveRecord::Migration[6.1]
  def change
    create_table :blog_photos do |t|
      t.references :blog, null: false, foreign_key: true, index: { unique: true }
      t.binary :data, null: false
      t.string :content_type, null: false
      t.integer :byte_size, null: false
      t.timestamps
    end
  end
end
