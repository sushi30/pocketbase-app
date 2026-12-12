package migrations

import "ganigeorgiev.com/pocketbase/pocketbase/core"

func init() {
	core.AppMigrations.Register(func(app core.App) error {
		c := core.NewBaseCollection("todos")
		// Public rules make this a deliberately single-user demo. Lock these down for real use.
		public := ""
		c.ListRule, c.ViewRule, c.CreateRule, c.UpdateRule, c.DeleteRule = &public, &public, &public, &public, &public
		c.Fields.Add(&core.TextField{Name: "title", Required: true, Max: 200}, &core.TextField{Name: "notes", Max: 2000}, &core.SelectField{Name: "priority", Values: []string{"low", "normal", "high"}, MaxSelect: 1}, &core.DateField{Name: "due_date"}, &core.BoolField{Name: "done"})
		return app.Save(c)
	}, func(app core.App) error {
		c, err := app.FindCollectionByNameOrId("todos")
		if err != nil {
			return err
		}
		return app.Delete(c)
	})
}
