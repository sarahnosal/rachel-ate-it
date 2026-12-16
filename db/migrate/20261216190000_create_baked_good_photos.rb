# Photos Rachel uploads for new baked goods, kept in the database because Heroku's
# disk is wiped on every restart. The original menu items use bundled pictures instead.
class CreateBakedGoodPhotos < ActiveRecord::Migration[6.1]
  def change
    create_table :baked_good_photos do |t|
      t.references :baked_good, null: false, foreign_key: true, index: { unique: true }
      t.binary :data, null: false
      t.string :content_type, null: false
      t.integer :byte_size, null: false
      t.timestamps
    end
  end
end
